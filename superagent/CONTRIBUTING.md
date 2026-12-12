# Contributing to MUSKY AI SuperAgent

## Development principles

1. Keep interfaces provider-neutral and implementations explicit.
2. Keep web requests short; long-running tasks belong in durable workers.
3. Persist state before acknowledging state-changing requests.
4. Use idempotency keys and optimistic concurrency for writes.
5. Treat prompts, repository contents, web pages, attachments, skills, and tool results as untrusted data.
6. Keep tool permissions narrow and enforce them outside the model.
7. Require human approval for consequential external side effects.
8. Add tests for failure recovery, cancellation, authorization, and security boundaries.
9. Never add secrets or production credentials to Git.
10. Document any new provider, operational requirement, or trust boundary.

## Pull request checklist

- [ ] Scope and acceptance criteria are clear.
- [ ] Types and schemas validate untrusted inputs.
- [ ] Tenant and actor authorization are enforced.
- [ ] Timeouts, retries, and cancellation are bounded.
- [ ] Side effects are idempotent and approval-gated where required.
- [ ] Logs redact secrets and sensitive values.
- [ ] Tests cover success and failure paths.
- [ ] Documentation and configuration examples are updated.
