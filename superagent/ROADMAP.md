# Implementation roadmap

## Phase 0 — Foundation
- [x] Define architecture, lifecycle, safety boundaries, and module contracts.
- [ ] Add run/task/event persistence schema.
- [ ] Add typed provider interfaces and configuration validation.
- [ ] Add unit tests for state transitions and policy decisions.

## Phase 1 — Single-agent durable runs
- [ ] Create run API with idempotency key.
- [ ] Implement queue, worker leases, heartbeat, retry, cancellation.
- [ ] Persist checkpoints and recover interrupted runs.
- [ ] Stream events to the UI.

## Phase 2 — Tools and sandboxes
- [ ] Typed tool registry and policy engine.
- [ ] Ephemeral sandbox adapter with resource/network constraints.
- [ ] Artifact manifest, checksum, upload/download.
- [ ] Approval request/approve/reject workflow.

## Phase 3 — Specialist agents and skills
- [ ] Planner emits validated task DAG.
- [ ] Research, coding, creative, and reviewer agents.
- [ ] Skill manifest, versioning, allow-listed tools, skill tests.
- [ ] Bounded delegation and concurrency.

## Phase 4 — Memory and gateway
- [ ] Scoped long-term memory with provenance and expiry.
- [ ] Retrieval, summarization, correction, and deletion.
- [ ] Signed webhook gateway and channel adapters.
- [ ] Delivery retries and transactional outbox.

## Phase 5 — Production hardening
- [ ] Auth, tenant isolation, quotas, rate limits.
- [ ] Metrics, tracing, spend controls, audit exports.
- [ ] Dependency and sandbox security review.
- [ ] Backup/restore, retention, incident procedures.
- [ ] Deployment pipeline with approval gate.

## Definition of done

A run taking longer than one worker process can survive a restart, resume from a checkpoint, respect resource budgets, use only granted tools, and produce auditable outputs. Sensitive side effects remain blocked until the user approves the exact action.
