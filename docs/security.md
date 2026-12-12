# Security Model

Assume prompts, repository files, web pages, retrieved memories, and tool outputs may contain malicious or misleading instructions. Treat them as untrusted data.

Required controls:
- Deny-by-default tool permissions and per-agent scopes.
- Ephemeral isolated execution environments.
- No host Docker socket or unrestricted host mounts.
- Network egress allowlists enforced outside the sandbox.
- CPU, memory, disk, process, and wall-clock quotas.
- Non-root execution and read-only base filesystem.
- Short-lived credentials from a secret manager.
- Secret redaction in traces, logs, and model context.
- Explicit approvals for consequential actions.
- Immutable approval payloads with expiration.
- Audit trail for tool calls and state transitions.
- Dependency pinning, vulnerability scanning, and SBOM generation.

Approval-required operations include deleting or overwriting user data, sending third-party messages, publishing content, spending money, changing access controls, and production deployment.

Tasks must support cancellation. Workers should stop scheduling steps after cancellation and terminate active sandbox processes. Preserve minimal audit evidence while respecting retention and deletion policies.
