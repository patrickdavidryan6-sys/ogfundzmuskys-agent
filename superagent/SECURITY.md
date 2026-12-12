# Security and trust boundaries

- Run generated code only in ephemeral isolated sandboxes (containers or microVMs), with non-root users, read-only base images, resource quotas, wall-clock limits, and explicit network egress policy.
- Never mount host credentials, SSH agents, Docker socket, or unrestricted host paths into a task sandbox.
- Use per-task, least-privilege tool capabilities and explicit allowlists.
- Treat user files, web pages, repository content, tool results, and model output as untrusted data. Prompt injection must not grant capabilities.
- Require human approval for deployment, production writes, external messages, financial transactions, account/security changes, and destructive actions.
- Store secrets in a secret manager. Never log values; redact tokens and personal data.
- Use signed gateway webhooks, replay protection, authorization, per-principal quotas, and idempotency keys.
- Audit tool calls, approval decisions, sandbox creation, artifact publication, and task state changes.
- Apply retention limits and deletion workflows to memories and artifacts. Do not persist sensitive personal data as reusable memory by default.
- Test cross-tenant isolation, sandbox escape attempts, tool escalation, replay, and prompt injection before production.

This is a baseline checklist, not a security certification.