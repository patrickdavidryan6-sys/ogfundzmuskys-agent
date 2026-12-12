"""SQLite-backed durable task and approval runtime.

This first runtime deliberately executes only explicitly registered local handlers.
It does not execute arbitrary model-generated shell commands.
"""
from __future__ import annotations

import hashlib
import json
import sqlite3
import time
import uuid
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Callable, Iterable


class RuntimeErrorBase(Exception):
    """Base runtime exception."""


class InvalidTransition(RuntimeErrorBase):
    """Raised when a state transition is not allowed."""


class ApprovalError(RuntimeErrorBase):
    """Raised when an approval is missing, expired, or already consumed."""


def _json(value: Any) -> str:
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def _hash(value: Any) -> str:
    return hashlib.sha256(_json(value).encode("utf-8")).hexdigest()


class Runtime:
    """Durable task orchestration and manual tool-approval gate."""

    def __init__(self, database: str | Path = "musky-agent.db") -> None:
        self.database = str(database)
        Path(self.database).expanduser().resolve().parent.mkdir(parents=True, exist_ok=True)
        self._initialize()

    @contextmanager
    def _db(self):
        conn = sqlite3.connect(self.database, timeout=10, isolation_level=None)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        conn.execute("PRAGMA busy_timeout = 10000")
        try:
            yield conn
        finally:
            conn.close()

    def _initialize(self) -> None:
        with self._db() as db:
            db.execute("PRAGMA journal_mode = WAL")
            db.executescript("""
                CREATE TABLE IF NOT EXISTS runs (
                    id TEXT PRIMARY KEY,
                    title TEXT NOT NULL,
                    status TEXT NOT NULL,
                    created_at REAL NOT NULL,
                    updated_at REAL NOT NULL,
                    idempotency_key TEXT UNIQUE
                );
                CREATE TABLE IF NOT EXISTS tasks (
                    id TEXT PRIMARY KEY,
                    run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
                    position INTEGER NOT NULL,
                    description TEXT NOT NULL,
                    status TEXT NOT NULL,
                    output_json TEXT,
                    worker_id TEXT,
                    lease_until REAL,
                    created_at REAL NOT NULL,
                    updated_at REAL NOT NULL,
                    UNIQUE(run_id, position)
                );
                CREATE TABLE IF NOT EXISTS approvals (
                    id TEXT PRIMARY KEY,
                    run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
                    tool_name TEXT NOT NULL,
                    arguments_json TEXT NOT NULL,
                    payload_hash TEXT NOT NULL,
                    status TEXT NOT NULL,
                    requested_at REAL NOT NULL,
                    expires_at REAL NOT NULL,
                    decided_at REAL,
                    decided_by TEXT,
                    result_json TEXT
                );
                CREATE TABLE IF NOT EXISTS events (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
                    event_type TEXT NOT NULL,
                    payload_json TEXT NOT NULL,
                    created_at REAL NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_tasks_run_status ON tasks(run_id, status, position);
                CREATE INDEX IF NOT EXISTS idx_events_run_id ON events(run_id, id);
                CREATE INDEX IF NOT EXISTS idx_approvals_status ON approvals(status, expires_at);
            """)

    def _event(self, db: sqlite3.Connection, run_id: str, event_type: str, payload: Any) -> None:
        db.execute(
            "INSERT INTO events(run_id,event_type,payload_json,created_at) VALUES(?,?,?,?)",
            (run_id, event_type, _json(payload), time.time()),
        )

    def create_run(
        self, title: str, steps: Iterable[str], idempotency_key: str | None = None
    ) -> dict[str, Any]:
        title = title.strip()
        normalized = [str(step).strip() for step in steps if str(step).strip()]
        if not title:
            raise ValueError("title is required")
        if not normalized:
            raise ValueError("at least one non-empty step is required")
        now, run_id = time.time(), str(uuid.uuid4())
        with self._db() as db:
            db.execute("BEGIN IMMEDIATE")
            if idempotency_key:
                existing = db.execute(
                    "SELECT * FROM runs WHERE idempotency_key=?", (idempotency_key,)
                ).fetchone()
                if existing:
                    db.execute("COMMIT")
                    return self.get_run(existing["id"])
            db.execute(
                "INSERT INTO runs(id,title,status,created_at,updated_at,idempotency_key) VALUES(?,?,?,?,?,?)",
                (run_id, title, "queued", now, now, idempotency_key),
            )
            for position, description in enumerate(normalized):
                db.execute(
                    """INSERT INTO tasks(id,run_id,position,description,status,created_at,updated_at)
                       VALUES(?,?,?,?,?,?,?)""",
                    (str(uuid.uuid4()), run_id, position, description, "queued", now, now),
                )
            self._event(db, run_id, "run.created", {"title": title, "steps": len(normalized)})
            db.execute("COMMIT")
        return self.get_run(run_id)

    def get_run(self, run_id: str) -> dict[str, Any]:
        with self._db() as db:
            run = db.execute("SELECT * FROM runs WHERE id=?", (run_id,)).fetchone()
            if not run:
                raise KeyError(f"run not found: {run_id}")
            tasks = db.execute(
                "SELECT * FROM tasks WHERE run_id=? ORDER BY position", (run_id,)
            ).fetchall()
        return {
            **dict(run),
            "tasks": [
                {**dict(task), "output": json.loads(task["output_json"]) if task["output_json"] else None}
                for task in tasks
            ],
        }

    def list_events(self, run_id: str) -> list[dict[str, Any]]:
        with self._db() as db:
            rows = db.execute(
                "SELECT * FROM events WHERE run_id=? ORDER BY id", (run_id,)
            ).fetchall()
        return [{**dict(row), "payload": json.loads(row["payload_json"])} for row in rows]

    def claim_next_task(self, run_id: str, worker_id: str, lease_seconds: int = 60) -> dict[str, Any] | None:
        if not worker_id.strip() or lease_seconds < 1:
            raise ValueError("worker_id and positive lease_seconds are required")
        now = time.time()
        with self._db() as db:
            db.execute("BEGIN IMMEDIATE")
            run = db.execute("SELECT status FROM runs WHERE id=?", (run_id,)).fetchone()
            if not run:
                raise KeyError(f"run not found: {run_id}")
            # Manual-autonomy mode pauses all scheduling while any action awaits a human.
            if run["status"] in {"completed", "cancelled", "failed", "awaiting_approval"}:
                db.execute("COMMIT")
                return None
            # Expired leases are recoverable after worker/process interruption.
            db.execute(
                """UPDATE tasks SET status='queued',worker_id=NULL,lease_until=NULL,updated_at=?
                   WHERE run_id=? AND status='running' AND lease_until < ?""",
                (now, run_id, now),
            )
            task = db.execute(
                """SELECT t.* FROM tasks t
                   WHERE t.run_id=? AND t.status='queued'
                     AND NOT EXISTS (
                       SELECT 1 FROM tasks p WHERE p.run_id=t.run_id
                         AND p.position < t.position AND p.status != 'completed'
                     )
                   ORDER BY t.position LIMIT 1""",
                (run_id,),
            ).fetchone()
            if not task:
                db.execute("COMMIT")
                return None
            lease_until = now + lease_seconds
            db.execute(
                "UPDATE tasks SET status='running',worker_id=?,lease_until=?,updated_at=? WHERE id=?",
                (worker_id, lease_until, now, task["id"]),
            )
            db.execute("UPDATE runs SET status='running',updated_at=? WHERE id=?", (now, run_id))
            self._event(db, run_id, "task.claimed", {"task_id": task["id"], "worker_id": worker_id})
            db.execute("COMMIT")
        return {**dict(task), "status": "running", "worker_id": worker_id, "lease_until": lease_until}

    def complete_task(self, task_id: str, output: Any) -> dict[str, Any]:
        now = time.time()
        with self._db() as db:
            db.execute("BEGIN IMMEDIATE")
            task = db.execute("SELECT * FROM tasks WHERE id=?", (task_id,)).fetchone()
            if not task:
                raise KeyError(f"task not found: {task_id}")
            if task["status"] != "running":
                raise InvalidTransition(f"cannot complete task in state {task['status']}")
            db.execute(
                """UPDATE tasks SET status='completed',output_json=?,lease_until=NULL,updated_at=?
                   WHERE id=?""",
                (_json(output), now, task_id),
            )
            remaining = db.execute(
                "SELECT COUNT(*) AS n FROM tasks WHERE run_id=? AND status!='completed'",
                (task["run_id"],),
            ).fetchone()["n"]
            if remaining == 0:
                db.execute("UPDATE runs SET status='completed',updated_at=? WHERE id=?", (now, task["run_id"]))
            self._event(db, task["run_id"], "task.completed", {"task_id": task_id, "output": output})
            db.execute("COMMIT")
        return self.get_run(task["run_id"])

    def request_tool_approval(
        self, run_id: str, tool_name: str, arguments: dict[str, Any], ttl_seconds: int = 900
    ) -> dict[str, Any]:
        if ttl_seconds < 1 or not tool_name.strip():
            raise ValueError("tool_name and positive ttl_seconds are required")
        now, approval_id = time.time(), str(uuid.uuid4())
        payload_hash = _hash({"tool": tool_name, "arguments": arguments})
        with self._db() as db:
            db.execute("BEGIN IMMEDIATE")
            run = db.execute("SELECT status FROM runs WHERE id=?", (run_id,)).fetchone()
            if not run:
                raise KeyError(f"run not found: {run_id}")
            if run["status"] in {"completed", "cancelled", "failed"}:
                raise InvalidTransition("cannot request approval for a terminal run")
            db.execute(
                """INSERT INTO approvals(id,run_id,tool_name,arguments_json,payload_hash,status,requested_at,expires_at)
                   VALUES(?,?,?,?,?,?,?,?)""",
                (approval_id, run_id, tool_name, _json(arguments), payload_hash, "pending", now, now + ttl_seconds),
            )
            db.execute("UPDATE runs SET status='awaiting_approval',updated_at=? WHERE id=?", (now, run_id))
            self._event(db, run_id, "approval.requested", {
                "approval_id": approval_id, "tool_name": tool_name, "arguments": arguments,
                "payload_hash": payload_hash, "expires_at": now + ttl_seconds,
            })
            db.execute("COMMIT")
        return {
            "id": approval_id, "run_id": run_id, "tool_name": tool_name,
            "arguments": arguments, "payload_hash": payload_hash,
            "status": "pending", "expires_at": now + ttl_seconds,
        }

    def approve_and_execute(
        self, approval_id: str, approver: str, handlers: dict[str, Callable[[dict[str, Any]], Any]]
    ) -> Any:
        if not approver.strip():
            raise ValueError("approver identity is required")
        now = time.time()
        with self._db() as db:
            db.execute("BEGIN IMMEDIATE")
            approval = db.execute("SELECT * FROM approvals WHERE id=?", (approval_id,)).fetchone()
            if not approval:
                raise ApprovalError("approval not found")
            if approval["status"] != "pending":
                raise ApprovalError(f"approval is {approval['status']}")
            if approval["expires_at"] < now:
                db.execute("UPDATE approvals SET status='expired' WHERE id=?", (approval_id,))
                db.execute("COMMIT")
                raise ApprovalError("approval expired")
            handler = handlers.get(approval["tool_name"])
            if handler is None:
                db.execute("COMMIT")
                raise ApprovalError("tool is not registered")
            args = json.loads(approval["arguments_json"])
            if _hash({"tool": approval["tool_name"], "arguments": args}) != approval["payload_hash"]:
                db.execute("COMMIT")
                raise ApprovalError("approved payload hash mismatch")
            # Consume approval before invoking external code to prevent replay.
            db.execute(
                "UPDATE approvals SET status='executing',decided_at=?,decided_by=? WHERE id=?",
                (now, approver, approval_id),
            )
            self._event(db, approval["run_id"], "approval.consumed", {
                "approval_id": approval_id, "approver": approver,
                "payload_hash": approval["payload_hash"],
            })
            db.execute("COMMIT")
        try:
            result = handler(args)
            result_json = _json(result)
            final_status = "executed"
        except Exception as exc:
            result_json = _json({"error": str(exc), "type": type(exc).__name__})
            final_status = "execution_failed"
            with self._db() as db:
                db.execute(
                    "UPDATE approvals SET status=?,result_json=? WHERE id=?",
                    (final_status, result_json, approval_id),
                )
                self._event(db, approval["run_id"], "tool.failed", {
                    "approval_id": approval_id, "tool_name": approval["tool_name"],
                    "error_type": type(exc).__name__,
                })
            raise
        with self._db() as db:
            db.execute(
                "UPDATE approvals SET status=?,result_json=? WHERE id=?",
                (final_status, result_json, approval_id),
            )
            self._event(db, approval["run_id"], "tool.executed", {
                "approval_id": approval_id, "tool_name": approval["tool_name"],
                "result": result,
            })
            # Approval gates pause the run; execution does not silently resume task scheduling.
            db.execute("UPDATE runs SET status='running',updated_at=? WHERE id=?", (time.time(), approval["run_id"]))
        return result

    def reject_approval(self, approval_id: str, approver: str, reason: str = "") -> None:
        now = time.time()
        with self._db() as db:
            db.execute("BEGIN IMMEDIATE")
            approval = db.execute("SELECT * FROM approvals WHERE id=?", (approval_id,)).fetchone()
            if not approval or approval["status"] != "pending" or approval["expires_at"] < now:
                db.execute("COMMIT")
                raise ApprovalError("approval is missing, expired, or already decided")
            db.execute(
                "UPDATE approvals SET status='rejected',decided_at=?,decided_by=? WHERE id=?",
                (now, approver, approval_id),
            )
            db.execute("UPDATE runs SET status='running',updated_at=? WHERE id=?", (now, approval["run_id"]))
            self._event(db, approval["run_id"], "approval.rejected", {
                "approval_id": approval_id, "approver": approver, "reason": reason,
            })
            db.execute("COMMIT")

    def cancel_run(self, run_id: str) -> None:
        now = time.time()
        with self._db() as db:
            db.execute("BEGIN IMMEDIATE")
            run = db.execute("SELECT status FROM runs WHERE id=?", (run_id,)).fetchone()
            if not run:
                raise KeyError(f"run not found: {run_id}")
            if run["status"] == "completed":
                raise InvalidTransition("completed runs cannot be cancelled")
            db.execute("UPDATE runs SET status='cancelled',updated_at=? WHERE id=?", (now, run_id))
            db.execute(
                "UPDATE tasks SET status='cancelled',lease_until=NULL,updated_at=? WHERE run_id=? AND status IN ('queued','running')",
                (now, run_id),
            )
            db.execute(
                "UPDATE approvals SET status='cancelled' WHERE run_id=? AND status='pending'", (run_id,)
            )
            self._event(db, run_id, "run.cancelled", {})
            db.execute("COMMIT")
