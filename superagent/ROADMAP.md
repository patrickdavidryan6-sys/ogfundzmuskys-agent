# Roadmap

## Phase 1 — Harness foundation
- [x] Define task lifecycle, roles, trust boundaries, and module contracts.
- [x] Add typed task, step, event, memory, and approval models.
- [ ] Add durable Postgres task/event/memory adapters.
- [ ] Add Redis-backed leases, queues, and distributed rate limits.

## Phase 2 — Execution
- [ ] Implement orchestrator with bounded retries, budgets, cancellation, and checkpoint recovery.
- [ ] Implement container/microVM sandbox adapter with resource/network policies.
- [ ] Implement tool registry with schemas, scopes, idempotency, and audit logging.
- [ ] Implement skill loader with version pinning and manifest validation.

## Phase 3 — Multi-agent workflows
- [ ] Add researcher, engineer, creator, and reviewer workers.
- [ ] Add parallel execution with dependency-aware scheduling.
- [ ] Add independent verification and evidence-backed reports.

## Phase 4 — Gateway and operations
- [ ] Add authenticated webhook and chat adapters.
- [ ] Add user/project authorization, quotas, observability, and admin controls.
- [ ] Add CI tests, security tests, and deployment approval workflow.

## Phase 5 — Product integration
- [ ] Connect harness to MUSKY AI Studio UI and artifact library.
- [ ] Add dashboard for tasks, agent activity, approvals, memory, and artifacts.
- [ ] Add configurable model/provider routing and usage metering.