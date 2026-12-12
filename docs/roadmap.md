# Roadmap

## Phase 0 — Foundation
- [x] Repository charter and architecture baseline
- [x] Define core components and trust boundaries
- [ ] Add Python workspace and lint/test tooling
- [ ] Add CI workflow

## Phase 1 — Durable agent runtime
- [ ] Task state machine and persistence
- [ ] Planner and structured execution plans
- [ ] Worker leases, retries, timeouts, cancellation
- [ ] Checkpoint and resume
- [ ] Structured event stream

## Phase 2 — Tools, skills, and memory
- [ ] JSON-schema tool registry
- [ ] Permission and approval policy engine
- [ ] Versioned skills loader
- [ ] Episodic and semantic memory interfaces
- [ ] Provenance-aware retrieval

## Phase 3 — Sandboxes and subagents
- [ ] Sandbox provider interface
- [ ] Ephemeral Docker executor
- [ ] Resource and network restrictions
- [ ] Supervisor and specialist subagents
- [ ] Artifact collection and validation

## Phase 4 — Interfaces and gateway
- [ ] FastAPI service
- [ ] Next.js task workspace
- [ ] Streaming task events
- [ ] Webhook gateway
- [ ] Telegram/Discord adapters

## Phase 5 — Production readiness
- [ ] Authentication and tenant isolation
- [ ] Usage limits and cost budgets
- [ ] OpenTelemetry traces and metrics
- [ ] Security and recovery testing
- [ ] Deployment templates and operations guide

## Release criteria
A production release needs automated tests for task recovery, cancellation, sandbox isolation, permission enforcement, approval binding, tenant isolation, and secret redaction.
