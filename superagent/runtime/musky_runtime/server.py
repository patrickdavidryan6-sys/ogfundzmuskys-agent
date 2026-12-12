"""CLI entry point for the local HTTP API."""
import argparse
import os

from .api import serve


def main() -> None:
    parser = argparse.ArgumentParser(description="Run the MUSKY AI local runtime API")
    parser.add_argument("--db", default=os.getenv("MUSKY_AGENT_DB", "musky-agent.db"))
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    serve(args.db, args.host, args.port)


if __name__ == "__main__":
    main()
