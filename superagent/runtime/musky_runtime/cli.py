"""Command-line interface for the MUSKY AI runtime."""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path

from .runtime import Runtime


def main() -> None:
    parser = argparse.ArgumentParser(prog="musky-agent", description="MUSKY AI durable task runtime")
    parser.add_argument("--db", default=os.getenv("MUSKY_AGENT_DB", "musky-agent.db"))
    commands = parser.add_subparsers(dest="command", required=True)

    create = commands.add_parser("create", help="create a durable run")
    create.add_argument("title")
    create.add_argument("--step", action="append", required=True, dest="steps")
    create.add_argument("--idempotency-key")

    show = commands.add_parser("show", help="show a run")
    show.add_argument("run_id")

    events = commands.add_parser("events", help="list run events")
    events.add_argument("run_id")

    cancel = commands.add_parser("cancel", help="cancel a run")
    cancel.add_argument("run_id")

    args = parser.parse_args()
    runtime = Runtime(Path(args.db).expanduser())
    if args.command == "create":
        result = runtime.create_run(args.title, args.steps, args.idempotency_key)
    elif args.command == "show":
        result = runtime.get_run(args.run_id)
    elif args.command == "events":
        result = runtime.list_events(args.run_id)
    else:
        runtime.cancel_run(args.run_id)
        result = {"run_id": args.run_id, "status": "cancelled"}
    print(json.dumps(result, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
