# MUSKY AI Runtime — v0.1

A first executable foundation for long-running tasks. It uses Python 3.11+ and SQLite from the standard library; no external service or API key is required.

## What works

- Durable runs and ordered task steps stored in SQLite.
- Idempotent run creation using caller-supplied keys.
- Worker leases and recovery of tasks whose leases expired.
- Checkpoint-like task outputs and append-only lifecycle events.
- Explicit approval requests bound to a SHA-256 hash of the exact tool name and arguments.
- Single-use approval consumption, expiry, rejection, and cancellation.
- Only explicitly registered handlers can execute after approval.
- Local HTTP API for run creation, listing, inspection, events, and cancellation.
- Optional bearer authentication; loopback-only binding by default.

**Manual autonomy is the default:** the runtime never invokes a tool simply because a model or task requested it. A human must approve the exact action, and the caller must provide the registered handler. This starter does not execute arbitrary shell commands, run model calls, or provide a production sandbox.

## Install

From the repository root:

```bash
cd superagent/runtime
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS/Linux:
source .venv/bin/activate
python -m pip install -e .
```

## Create and inspect a run

```bash
musky-agent create "Prepare a research report" \
  --step "Collect primary sources" \
  --step "Compare evidence" \
  --step "Write the report"

musky-agent show <RUN_ID>
musky-agent events <RUN_ID>
musky-agent cancel <RUN_ID>
```

If the CLI command is not on PATH, use:

```bash
python -m musky_runtime.cli create "Example" --step "First task"
```

The database defaults to `musky-agent.db`. Set `MUSKY_AGENT_DB` or pass `--db` to choose another path. Back up the database while the runtime is stopped.

## Start the local API\n\nInstall the package, then run:\n\n```bash\nmusky-agent-api --host 127.0.0.1 --port 8765\n```\n\nThe API exposes `GET /health`, `GET /api/runs`, `POST /api/runs`, `GET /api/runs/{id}`, `GET /api/runs/{id}/events`, and `POST /api/runs/{id}/cancel`. Set `MUSKY_AGENT_API_TOKEN` to require a Bearer token. The server refuses non-loopback binding without a token. Keep this development API private; authentication alone is not sufficient for public exposure.\n\n## Use from Python

```python
from musky_runtime import Runtime

runtime = Runtime("musky-agent.db")
run = runtime.create_run("Build a feature", ["Inspect", "Implement", "Test"])
task = runtime.claim_next_task(run["id"], worker_id="worker-1")
if task:
    # Your worker performs only the assigned bounded task.
    runtime.complete_task(task["id"], {"summary": "Inspection complete"})

approval = runtime.request_tool_approval(
    run["id"], "publish_preview", {"project": "demo", "channel": "preview"}
)

# Invoke this only after a human has reviewed and approved the exact payload.
result = runtime.approve_and_execute(
    approval["id"],
    approver="human-operator",
    handlers={"publish_preview": lambda args: {"accepted": args["project"]}},
)
```

Do not register a handler for arbitrary shell execution. Production integrations must enforce tool schemas, tenant authorization, external sandbox isolation, network egress policy, secrets management, and audit retention outside the model.

## Tests

```bash
python -m unittest discover -s tests -t . -v
```

## Runtime limitations

This is a local single-node foundation, not yet a distributed worker service. SQLite is appropriate for development and a single process family; multi-host production deployments should move state and leases to PostgreSQL or another transactional database. The next milestones are PostgreSQL persistence, worker heartbeat, retry policy, model adapters, sandbox provider, and message gateway.
