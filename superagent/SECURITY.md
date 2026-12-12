# Security model

Security is a design requirement, not a later hardening step.

## Default-deny execution

- Tools are unavailable unless explicitly registered and granted to the run.
- Validate tool inputs against strict schemas; validate output size and type.
- Enforce network egress allow-lists in sandbox environments.
- Never mount host home directories, SSH agents, cloud metadata endpoints, or production credentials into an untrusted sandbox.
- Treat repository files, web pages, model output, skills, and user uploads as untrusted data, not policy instructions.

## Approval-required actions

Require explicit, scoped human approval before:
- production deployment or release;
- deleting or overwriting user data or important branches;
- sending messages or publishing content externally;
- financial transactions or purchases;
- changing account, access-control, or security settings;
- granting new capabilities or broadening sandbox/network permissions.

Approvals must bind to the exact action, target, and relevant content hash, expire, and be consumed once.

## Secrets

- Keep API keys in encrypted server-side secret stores.
- Never send secrets to model context, browser code, logs, artifacts, or sandbox environment variables unless narrowly required.
- Redact credentials and personal data from telemetry.
- Rotate credentials and scope them to the smallest required permissions.

## Isolation

- Create ephemeral workspaces per task or run.
- Run commands as non-root with CPU, memory, disk, process, and wall-clock limits.
- Apply outbound network restrictions and block cloud metadata IP ranges.
- Destroy sandboxes after artifact collection and retention checks.

## Auditability

Record actor, run/task ID, tool name, normalized arguments (with secrets redacted), approval reference, result status, timestamps, and artifact hashes. Provide retention and deletion controls.

## Threat model

Assume prompt injection, malicious repositories, poisoned skills, compromised dependencies, malicious tool output, and accidental destructive commands. The policy engine, not the model, enforces capabilities.
