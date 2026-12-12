# MUSKY AI SuperAgent Harness

An open-source, long-horizon agent runtime for research, software engineering, and creative production. The system plans complex requests, delegates bounded work to specialist agents, executes tools in isolated workspaces, persists checkpoints and memory, and routes events through a message gateway.

## Design principles

- **Resumable by default:** every run is a durable state machine with checkpoints and explicit status.
- **Least privilege:** tools are allow-listed per run; sandboxes are isolated; secrets stay server-side.
- **Human control:** approval gates for deployment, destructive operations, external messages, and other sensitive actions.
- **Observable:** structured run events, tool traces, cost/time budgets, and artifact manifests.
- **Provider-neutral:** model, sandbox, memory, and messaging adapters are replaceable.

## Runtime lifecycle

`queued -> planning -> running -> waiting_approval | waiting_input | completed | failed | cancelled`

The orchestrator persists each transition and schedules the next step. Long-running work must not depend on a single HTTP request staying open.

## Planned modules

| Module | Responsibility |
| --- | --- |
| Orchestrator | Run lifecycle, task graph, budgets, retries, checkpoints |
| Planner | Convert user intent into bounded, verifiable subtasks |
| Subagents | Research, coding, testing, creative, reviewer roles |
| Sandbox | Per-run isolated workspace, command policy, artifacts |
| Tools | Typed, permissioned capabilities with audit logs |
| Skills | Versioned reusable workflows and instructions |
| Memory | Project facts, decisions, summaries, retrieval |
| Gateway | Webhooks, chat channels, event delivery |
| API/UI | Create, inspect, approve, resume, cancel runs |

## Repository integration

This harness currently lives under `superagent/` in the existing MUSKY agent repository. It is an additive foundation; the existing Eve agent and image studio remain intact.

## Local development

The existing repository is an Eve/Next.js project. Install its dependencies using the repository's lockfile and run its existing development command. The harness design documents and contracts are independent of the current agent UI.

See [ARCHITECTURE.md](./ARCHITECTURE.md), [SECURITY.md](./SECURITY.md), and [ROADMAP.md](./ROADMAP.md).
