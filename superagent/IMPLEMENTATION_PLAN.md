# MUSKY AI SuperAgent — Implementation Plan

This is the implementation contract for turning the architecture into a working long-horizon runtime. The existing Next.js + Eve application and creative studio remain the product shell.

## Product objective

Build an open-source SuperAgent that can research, code, and create over multi-step sessions lasting minutes or hours. Runs must survive worker restarts, provide observable progress, and require approval for consequential side effects.

## Architecture decisions

- Keep Next.js + TypeScript + Eve as the current app and agent foundation.
- Use a durable database as source of truth for run/task/checkpoint records.
- Use a durable queue and separate worker process for long-running work; never hold one HTTP request open for the duration of a run.
- Use an explicit provider interface for model, sandbox, memory, and gateway integrations.
- Start with one orchestrator and bounded specialist agents: researcher, coder, creative, reviewer.
- Isolate untrusted code in ephemeral sandbox environments with hard resource/time limits and default-deny network egress.
- Keep credentials in server-side secret storage. Do not pass broad credentials to models or untrusted sandboxes.
- Require approval bound to the exact action, target, and content hash before publishing, external messaging, destructive writes, financial actions, permission changes, or production deployment.

## Runtime lifecycle

`queued -> planning -> running -> waiting_approval | waiting_input | verifying | completed | failed | cancelled`

Each transition is persisted. Workers claim tasks with leases, heartbeat while active, and use bounded retries. A checkpoint records completed step IDs, summarized context, output artifact references, and the next resumable step. All externally visible writes must be idempotent.

## Initial stack

| Concern | Initial choice |
| --- | --- |
| Product UI | Existing Next.js + React + TypeScript |
| Agent runtime | Existing Eve integration |
| API | Next.js route handlers for admission and read operations |
| Durable data | PostgreSQL via a repository abstraction |
| Queue | Durable queue adapter; select provider during infrastructure setup |
| Live updates | SSE with durable event cursor |
| Sandboxes | Provider adapter; production-grade isolated runtime required |
| Memory | PostgreSQL metadata and provenance-aware retrieval adapter |
| Tests | TypeScript typecheck, unit and integration tests |
| Deployment | Existing Vercel app; worker deployment configured separately |

Do not pretend a provider is configured merely because its interface exists. The app must fail closed when durable storage, worker queue, or secure sandbox settings are missing in production.

## Milestones

### M0 — Foundation
- [x] Architecture and security contracts
- [x] Task and gateway data contracts
- [ ] Configuration validation and typed provider interfaces
- [ ] CI checks and test conventions

### M1 — Durable single-agent runs
- [ ] Database schema and migrations for runs, tasks, events, checkpoints
- [ ] Idempotent run creation API
- [ ] Worker leases, heartbeats, retry policy, cancellation
- [ ] Persisted checkpoints and restart recovery
- [ ] SSE event replay with cursor

### M2 — Tool and approval governance
- [ ] Strict schema validation for all tool inputs and outputs
- [ ] Per-run allow-list and actor authorization
- [ ] Risk classifier and approval request records
- [ ] Immutable, expiring, single-use approval tokens
- [ ] Redacted append-only audit log

### M3 — Sandbox and artifacts
- [ ] Sandbox provider interface
- [ ] Ephemeral isolated sandbox integration
- [ ] CPU, memory, disk, process, wall-clock limits
- [ ] Network egress allow-list and metadata endpoint blocking
- [ ] Artifact upload, checksum, metadata, and retention

### M4 — Planning and delegation
- [ ] Planner emits validated task DAG
- [ ] Researcher, coder, creative, and reviewer implementations
- [ ] Bounded concurrency and subagent budgets
- [ ] Structured handoff schema and independent reviewer
- [ ] Skills loader with version, permissions, tests, and provenance

### M5 — Memory and message gateway
- [ ] Session, task, project, and user memory scopes
- [ ] Provenance and freshness for remembered facts
- [ ] Memory correction/deletion controls
- [ ] Signed inbound webhook adapters
- [ ] Outbox-backed outbound delivery and deduplication
- [ ] Tenant and conversation isolation

### M6 — Production readiness
- [ ] Authentication, authorization, tenant quotas
- [ ] Usage and spend limits
- [ ] OpenTelemetry traces, metrics, and audit exports
- [ ] Recovery, cancellation, isolation, and approval integration tests
- [ ] Operations, backup, retention, and incident runbooks
- [ ] Deployment approval workflow

## Definition of done

A long-running job survives a worker restart, resumes from its last committed checkpoint without repeating side effects, respects per-run limits, can be cancelled, uses only explicitly granted tools, and produces an auditable final report with artifact references. No production deployment or consequential external action occurs without explicit approval.
