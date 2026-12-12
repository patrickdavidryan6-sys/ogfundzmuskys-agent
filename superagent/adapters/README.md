# Adapter interfaces

Implement provider adapters behind narrow interfaces. Do not couple core orchestration to a single vendor.

Expected adapters:
- `SandboxProvider`: create, execute, collect artifacts, terminate.
- `ModelProvider`: structured generation, tool-call streaming, usage reporting.
- `MemoryStore`: scoped search, upsert, expire, delete.
- `QueueProvider`: enqueue, lease, heartbeat, acknowledge, retry.
- `MessageGateway`: verify inbound signatures, normalize messages, deliver outbound events.
- `ArtifactStore`: persist and retrieve immutable artifact blobs.

Each adapter must declare capabilities, limits, authentication requirements, and failure semantics, and provide a contract test suite.
