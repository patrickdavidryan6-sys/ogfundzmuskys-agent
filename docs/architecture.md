# MUSKY AI SuperAgent Architecture

## Execution model
A user request creates a durable Task. The orchestrator validates it, creates a structured plan, and schedules steps. Persist every state transition transactionally. Workers claim steps with renewable leases so abandoned work can be recovered.

Task states: queued, planning, awaiting_approval, running, checkpointed, completed, failed, cancelled.

Each step records an idempotency key, input/output artifact references, retry policy, timeout, and execution budget.

## Supervisor and subagents
The supervisor decomposes work into bounded subtasks and assigns specialist agents. Subagents receive only the scoped context and tools needed for their assignment. Results return as typed artifacts plus status; the supervisor verifies them before accepting completion.

Initial specialists: Researcher, Engineer, Creative, Reviewer.

## Memory
- Working memory: current task state and recent observations.
- Episodic memory: completed task summaries and decisions.
- Semantic memory: durable project facts and indexed documents.

Memory records need provenance, scope, timestamps, retention policy, and deletion support. Retrieved memories are context, not privileged instructions.

## Tools and skills
Tools are typed capabilities with JSON schemas, permission scopes, timeouts, idempotency behavior, and audit events. Skills are versioned instruction packages composing tools into repeatable workflows. Tool output is untrusted input.

## Sandboxes
Expose create, execute, inspect, collect-artifacts, and destroy operations. Production execution should use ephemeral containers or microVMs, read-only base images, non-root users, strict CPU/memory/disk/time limits, and restricted networking. Never mount the host Docker socket into an agent sandbox.

## Message gateway
Normalize web chat and external channel messages into an envelope: actor, channel, conversation, payload, attachments, and correlation ID. Outbound adapters enforce channel-specific rate limits.

## Human approval
Require explicit approval for destructive writes, external publication, financial actions, permission changes, and production deployment. Approval records bind to an immutable action payload and expire.

## Observability
Emit structured events for task creation, planning, step transitions, tool calls, sandbox lifecycle, approvals, retries, and artifact creation. Redact credentials and sensitive payloads.
