# Architecture

## Components

Message Gateway → Task API → Durable Task Store → Orchestrator → Specialist Workers → Tool Registry → Isolated Sandbox → Verifier → Approval & Delivery.

Memory service stores curated reusable facts with provenance, scope, sensitivity, and expiry. It is not a raw transcript dump.

## Long-horizon execution
1. Normalize each request into a task with stable ID, owner, scope, budget, and acceptance criteria.
2. Planner creates a dependency graph with bounded steps and checkpoints.
3. Orchestrator leases ready steps to specialist workers. Each step has an idempotency key and retry policy.
4. Workers access tools through scoped capabilities, not ambient credentials.
5. Sandbox snapshots and artifacts are attached to the task; workers resume from checkpoints.
6. Verifier checks outputs against acceptance criteria and runs required tests.
7. Approval policy blocks high-impact side effects pending user approval.
8. Delivery returns results, evidence, artifact references, and outstanding risks.

## Task states
queued → planning → running ↔ waiting_approval → verifying → completed. Terminal alternatives: failed and cancelled. Validate transitions centrally and persist every state change.

## Worker roles
- Researcher: source discovery, evidence extraction, claim/source mapping.
- Engineer: inspect, plan, modify, and test code inside a sandbox.
- Creator: generate and transform media through provider adapters.
- Reviewer: independently checks correctness, safety, tests, and acceptance criteria.
- Orchestrator: decomposes work, schedules agents, enforces budgets and approvals.

## Storage boundaries
Task store owns lifecycle and event log. Memory store owns curated reusable facts. Artifact store owns immutable outputs and sandbox snapshots. Secrets belong in a dedicated secret manager and are referenced by name only.

## Message gateway
Adapters verify signatures/authentication before normalizing inbound events. Deduplicate by provider event ID, map sender to an authorized principal, apply rate limits, and enqueue tasks. Outbound replies are separate from tool execution and have their own approval policy.