# MUSKY AI — Hybrid Runtime and Approval Policy

## Selected operating mode

- Autonomy: approval-based.
- Execution: hybrid local/cloud.
- Local development: Docker-backed sandbox when a Linux Docker daemon is available.
- Vercel deployment: Vercel Sandbox.
- Development fallback: Eve's just-bash provider only for local development/evaluation; it is not a production isolation boundary.

## Implemented controls

### Sandbox selection

`agent/sandbox.ts` uses `DefaultSandbox.environment()`, which selects its provider at build/preparation time:
- Vercel environment → Vercel Sandbox.
- Running Docker daemon → Docker.
- `eve dev` / `eve eval` without Docker → just-bash.
- Production build without a supported provider → sandbox open fails rather than silently running host commands.

The sandbox opens with network egress denied. Add explicit allow rules only for a justified task-specific requirement.

### Command execution

`agent/tools/run_sandbox_command.ts` executes commands only through the current Eve sandbox. Every invocation uses Eve's `always()` approval policy. Inputs are bounded and output is truncated before being returned to the model.

This is an initial command runner, not a full coding-agent extension. Add file patching, repository operations, resource budgets, and structured test reporting as separate typed tools.

### Task planning

`agent/tools/plan_superagent_task.ts` uses a durable Eve workflow. It constructs a bounded plan and pauses for the user to approve or reject it. Approval accepts the plan only; it does not authorize deployment, publication, messaging, deletion, or other future side effects.

### Memory

`agent/memory/profile.ts` scopes file-backed memory to the authenticated tenant and principal. Anonymous or unscoped sessions receive no memory. Store only stable, non-sensitive context. For production multi-instance deployments, replace file-backed storage with a durable shared provider and verify tenant isolation and deletion behavior.

## Required before production

1. Verify Docker Desktop's Linux engine on Windows and run an isolation test.
2. Link the Vercel project and configure Vercel Sandbox credentials through the deployment environment.
3. Test deny-all egress and explicit host allowlisting.
4. Replace file memory with a shared durable provider if multiple runtime instances are used.
5. Implement a workflow-backed executor that runs approved plan steps and checkpoints each completed step.
6. Add tenant-scoped task/artifact persistence, quotas, cancellation, and idempotency.
7. Add authenticated gateway channels and webhook replay protection.
8. Add evals for approval bypass, cross-tenant memory access, sandbox escape attempts, retries, and interrupted workflow recovery.

## Approval boundaries

Approval to create a plan is not blanket consent to execute external actions. Require fresh, action-specific approval before:
- Deploying or publishing.
- Sending email, chat messages, or notifications.
- Deleting or overwriting user data.
- Changing permissions, secrets, or account configuration.
- Making purchases, financial transfers, or other consequential external changes.

Never treat approval as a substitute for authorization, tenant checks, idempotency, or audit logging.
