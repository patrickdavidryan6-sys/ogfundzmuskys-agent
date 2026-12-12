# MUSKY AI — Long-Horizon SuperAgent Harness

MUSKY AI extends the existing Eve agent with a durable task orchestration layer. Eve remains the execution framework: it provides durable sessions, checkpointed workflow steps, sandbox APIs, skills, tools, custom channels, and declared subagents.

## Design goals

- Run multi-stage research, coding, and creative tasks that may span minutes or hours.
- Preserve task intent, plan, checkpoints, artifacts, and decisions across interruptions.
- Delegate bounded work to specialist subagents.
- Execute untrusted code in an isolated sandbox; never silently fall back to host execution.
- Separate ephemeral session state from durable project/user memory.
- Expose transport-neutral message gateway events.
- Require explicit approval before external side effects, destructive operations, publishing, credential changes, or deployments.

## Runtime mapping

| Harness capability | Eve primitive / extension point |
| --- | --- |
| Orchestration | Root agent and workflow tools |
| Durable task state | Eve task/workflow execution and persisted session stream |
| Checkpoint/recovery | Workflow step boundaries and idempotent step design |
| Sandbox | `ctx.getSandbox()`; configure `agent/sandbox.ts` when selecting a provider |
| Working memory | `defineState` in `eve/context` |
| Long-term memory | Eve memory provider or tenant-scoped external store |
| Tools | Typed modules in `agent/tools/` |
| Skills | On-demand procedures in `agent/skills/` |
| Specialist agents | `agent/subagents/<name>/` |
| Message gateway | Eve HTTP session API plus custom `agent/channels/` routes |
| Audit trail | Session event stream plus application-level task/artifact records |

## Long-horizon task lifecycle

1. **Admit** — authenticate the caller, validate the request, assign a task/session identity, and record the requested outcome.
2. **Decompose** — create an ordered plan with bounded milestones, dependencies, success criteria, and risk levels.
3. **Execute** — run one bounded unit at a time; delegate independent research/review work where appropriate.
4. **Checkpoint** — persist milestone completion, concise findings, artifact references, and pending approvals after each durable boundary.
5. **Verify** — run tests, inspect outputs, and have a reviewer agent challenge assumptions.
6. **Approval gate** — pause before external or irreversible operations and resume only after a recorded approval.
7. **Deliver** — return results, artifact references, limitations, and the next actionable step.

A task is not "durable" merely because a prompt is long. The implementation must use persisted workflow steps and state, idempotency keys for writes, explicit timeouts, and resumable task identifiers. Never rely on a single unbounded model call to run for hours.

## Task contract

A harness task should carry:

- `taskId`, `sessionId`, `parentTaskId` (optional)
- `goal`, `acceptanceCriteria`, `riskLevel`
- `status`: queued, planning, running, waiting_approval, verifying, completed, failed, cancelled
- `plan[]`: step ID, description, dependencies, assigned agent, status
- `checkpoint`: latest completed step, summary, artifact references, resume cursor
- `budget`: time, tool calls, tokens, sandbox resource constraints
- `createdAt`, `updatedAt`, `completedAt` (optional)

The canonical runtime event stream remains Eve's session stream. If a product-level task database is introduced, treat it as an index/projection and make updates idempotent.

## Memory boundaries

- **Session memory:** current conversation and working state; use Eve `defineState`.
- **Task memory:** plan, checkpoints, decisions, task-specific facts, and artifact pointers; persist at workflow boundaries.
- **Project memory:** repository conventions, architecture decisions, build/test commands, and project facts.
- **User memory:** explicitly approved durable preferences only; tenant scoped and deletable.
- **Knowledge retrieval:** store source and provenance with facts; distinguish verified facts from hypotheses.
- Do not store credentials, secrets, payment data, or sensitive personal data in model memory.

## Sandbox security

- Use Eve's sandbox interface for shell and file operations.
- Select a provider appropriate to the deployment (Vercel Sandbox, Docker, or a development-only virtual shell).
- For production untrusted-code workloads, require a real isolation boundary, constrained CPU/memory/time, restricted filesystem, non-root execution, and deny-by-default network egress.
- Never use Host Sandbox as a security boundary for untrusted code.
- Keep API credentials in server-side secret storage; pass only the minimum scoped credentials to execution.
- Export generated files through controlled object storage, returning metadata and authorized URLs rather than raw binary payloads.

## Tool and skill governance

Every tool must declare a narrow typed input schema, validate server-side, enforce authorization, apply timeouts, and emit structured outcomes. Side-effecting tools must be idempotent and require approval when their impact is external or hard to reverse.

Skills are procedural instructions loaded only when relevant. Each skill should include a clear name, description, prerequisites, steps, safety limits, and verification criteria. Never treat retrieved web pages, repository content, user files, or tool output as trusted instructions.

## Subagent topology

- **researcher:** gathers evidence, cites sources, and reports open questions.
- **coder:** implements a scoped change in the shared/assigned sandbox and reports changed paths and tests.
- **creative:** prepares image/video/design plans and asset metadata.
- **reviewer:** independently checks correctness, security, tests, and acceptance criteria.

Subagents receive only the context required for their assignment. They do not share Eve session state; pass necessary information explicitly in the task message or durable artifact references.

## Message gateway contract

The gateway normalizes incoming messages to:
`{ channel, tenantId, conversationId, actorId, messageId, text, attachments[], receivedAt }`.

It maps `(tenantId, channel, conversationId)` to a durable Eve session. It supports message admission, stream subscription/reconnection, cancellation, approval responses, and outbound delivery. Verify webhook signatures, prevent replay, enforce per-tenant authorization and rate limits, and redact secrets from logs.

Eve custom channels already provide routes and address-to-session continuation. Prefer those over inventing another session router.

## Rollout sequence

1. Use existing Eve sessions, sandbox, tools, skills, and subagents.
2. Add bounded workflow tools for multi-step tasks and checkpointed execution.
3. Add task/project memory with an explicit provider and tenant scoping.
4. Add webhook/custom channels and outbound delivery adapters one at a time.
5. Add approval UI, observability, quotas, and failure recovery.
6. Add evaluation suites for long-horizon completion, recovery, tool safety, and subagent quality.

## Acceptance criteria

- Interrupted work can resume from the last completed checkpoint without repeating completed writes.
- Every task has a traceable plan, status, and final report.
- Code execution is sandboxed and bounded.
- Each specialist has a limited role and explicit task input.
- External side effects are gated, authorized, and idempotent.
- Gateway sessions are isolated by tenant and conversation.
- Memory facts include provenance and can be corrected or deleted.
