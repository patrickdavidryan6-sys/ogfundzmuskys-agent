"""Loopback HTTP API for the MUSKY AI local runtime.

The server binds to localhost by default. Set MUSKY_AGENT_API_TOKEN to require
Bearer authentication; never expose this development API directly to the internet.
"""
from __future__ import annotations

import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse
from typing import Any

from .runtime import Runtime

MAX_BODY = 1_000_000


def create_handler(runtime: Runtime, api_token: str | None = None):
    class Handler(BaseHTTPRequestHandler):
        server_version = "MUSKYAgent/0.1"

        def _send(self, status: int, payload: Any) -> None:
            body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)

        def _authorized(self) -> bool:
            if not api_token:
                return True
            return self.headers.get("Authorization", "") == f"Bearer {api_token}"

        def _body(self) -> dict[str, Any]:
            length = int(self.headers.get("Content-Length", "0"))
            if length < 1 or length > MAX_BODY:
                raise ValueError("request body must be between 1 byte and 1 MB")
            value = json.loads(self.rfile.read(length))
            if not isinstance(value, dict):
                raise ValueError("JSON body must be an object")
            return value

        def do_OPTIONS(self):
            self.send_response(204)
            self.send_header("Allow", "GET, POST, OPTIONS")
            self.send_header("Content-Length", "0")
            self.end_headers()

        def do_GET(self):
            if not self._authorized():
                return self._send(401, {"error": "unauthorized"})
            path = urlparse(self.path).path.rstrip("/")
            try:
                if path == "/health":
                    return self._send(200, {"ok": True, "service": "musky-agent-runtime"})
                if path == "/api/runs":
                    with runtime._db() as db:
                        rows = db.execute("SELECT id,title,status,created_at,updated_at FROM runs ORDER BY created_at DESC LIMIT 100").fetchall()
                    return self._send(200, {"runs": [dict(row) for row in rows]})
                if path.startswith("/api/runs/"):
                    parts = path.split("/")
                    run_id = parts[3]
                    if len(parts) == 5 and parts[4] == "events":
                        return self._send(200, {"events": runtime.list_events(run_id)})
                    return self._send(200, {"run": runtime.get_run(run_id)})
                return self._send(404, {"error": "not_found"})
            except KeyError as exc:
                return self._send(404, {"error": str(exc)})
            except Exception:
                return self._send(500, {"error": "internal_server_error"})

        def do_POST(self):
            if not self._authorized():
                return self._send(401, {"error": "unauthorized"})
            path = urlparse(self.path).path.rstrip("/")
            try:
                data = self._body()
                if path == "/api/runs":
                    title = data.get("title")
                    steps = data.get("steps")
                    if not isinstance(title, str) or not isinstance(steps, list) or not all(isinstance(x, str) for x in steps):
                        return self._send(400, {"error": "title and string[] steps are required"})
                    result = runtime.create_run(title, steps, data.get("idempotency_key"))
                    return self._send(201, {"run": result})
                if path.startswith("/api/runs/") and path.endswith("/cancel"):
                    run_id = path.split("/")[3]
                    runtime.cancel_run(run_id)
                    return self._send(200, {"run_id": run_id, "status": "cancelled"})
                return self._send(404, {"error": "not_found"})
            except (ValueError, json.JSONDecodeError) as exc:
                return self._send(400, {"error": str(exc)})
            except KeyError as exc:
                return self._send(404, {"error": str(exc)})
            except Exception as exc:
                return self._send(409, {"error": str(exc)})

        def log_message(self, _format: str, *_args) -> None:
            # Keep request logs free of user task content and credentials.
            return

    return Handler


def serve(database: str = "musky-agent.db", host: str = "127.0.0.1", port: int = 8765) -> None:
    token = os.getenv("MUSKY_AGENT_API_TOKEN")
    if host not in {"127.0.0.1", "::1", "localhost"} and not token:
        raise RuntimeError("MUSKY_AGENT_API_TOKEN is required when binding beyond loopback")
    runtime = Runtime(database)
    server = ThreadingHTTPServer((host, port), create_handler(runtime, token))
    print(f"MUSKY AI runtime API listening on http://{host}:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
