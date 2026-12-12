# Architecture

## High-level topology

```text
Client / Message Gateway
        |
        v
API: create / inspect / approve / resume / cancel
        |
        v
Durable Orchestrator ---- Event Store / Job Queue
        |                         |
        +---- Planner             +---- Workers
        |       |                       |
        |       +-- Task DAG            +-- Research agent
        |       +-- Budgets             +-- Coding agent
        |       +-- Approval gates      +-- Creative agent
        |                               +-- Review/test agent
        |
        +---- Tool Registry ---- Policy Engine ---- Audit Log
        |
        +---- Memory Service
        |
        +---- Sandbox Provider ---- Artifact Store
```

## Core entities

- **Run:** durable execution envelope: owner, intent, status, policy, budgets, timestamps, current checkpoint.
- **Task:** node in a dependency graph, assigned role, inputs, outputs, retry policy and status.
- **Checkpoint:** serialized, versioned continuation state written after meaningful transitions.
- **Event:** append-only record of lifecycle, agent, tool, approval, and artifact events.
- **Tool:** typed capability with schema, permission requirements, timeout, and audit metadata.
- **Skill:** versioned workflow package with trigger description, instructions, allowed tools, and tests.
- **Memory:** scoped item (user, project, run) with provenance, confidence, freshness, and retention policy.
- **Artifact:** output file with checksum, media type, size, and sandbox origin.

## Execution model

1. Validate request, user scope, policy, and resource budgets.
2. Planner produces a dependency graph of small, verifiable tasks.
3. Policy engine classifies side effects and requires approval where necessary.
4. Scheduler runs ready tasks with bounded concurrency in isolated sandboxes.
5. Workers emit events and produce structured outputs; failed tasks use bounded retries.
6. Reviewer verifies outputs against acceptance criteria.
7. Orchestrator persists checkpoint and either schedules more work, waits for approval/input, or finalizes.
8. Memory curator proposes durable facts/decisions; user/project scopes are kept separate.

## Long-horizon reliability

- Persist state before acknowledging a state-changing API request.
- Use idempotency keys for run creation, tool calls, and gateway deliveries.
- Use lease-based worker claims and heartbeat/timeout recovery.
- Never rely on process memory as the source of truth.
- Store continuation state with schema version and migration path.
- Apply per-run wall-clock, token, tool-call, concurrency, and spend budgets.
- Support pause, cancel, resume, and replay from the latest valid checkpoint.
- Use a transactional outbox for events that must be delivered externally.

## Agent contract

Every agent receives a narrow task, scoped memory, declared tools, deadlines, and acceptance criteria. It returns a structured result: `status`, `summary`, `artifacts`, `facts_to_remember`, and `handoff`. Agents cannot silently grant themselves additional tools or permissions.

## Suggested implementation stack

- UI/API: existing Next.js + TypeScript application.
- Orchestration: durable queue + PostgreSQL state, with workers separated from web requests.
- Model integration: adapter interface; use the project's configured provider rather than hard-coding a model.
- Memory: PostgreSQL metadata + vector retrieval adapter; summaries remain source-linked.
- Sandboxes: provider interface with ephemeral per-task environments and resource limits.
- Events: database outbox + WebSocket/SSE for live UI updates.
- Gateway: signed webhooks and channel adapters.
