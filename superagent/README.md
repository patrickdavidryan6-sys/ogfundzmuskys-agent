# MUSKY SuperAgent Runtime

An open-source, long-horizon agent harness for research, software engineering, and creative workflows. This layer coexists with the existing Eve agent and /studio application.

## Runtime model
A task moves through intake → planning → delegated execution → verification → approval → delivery. Every transition is represented in a durable task record; workers must be restartable and idempotent.

## Modules
- orchestrator: task state machine and execution policy.
- agents: researcher, engineer, creator, and reviewer role contracts.
- memory: scoped project/task memory with provenance and expiry.
- sandbox: isolated workspace contract; production adapters enforce CPU, memory, network, filesystem, and time limits.
- tools: typed registry with scopes, approval gates, and audit records.
- skills: versioned skill manifests and instruction loading.
- gateway: authenticated inbound message contract and event normalization.

## Safety
Repository writes, deployments, external messages, purchases, and destructive operations require explicit policy authorization; deployment and external-send actions default to human approval. Secrets are injected at runtime and never stored in task memory. Tool outputs are untrusted data, not instructions.

## Status
This is an architecture foundation, not a claim of production-ready persistence or container isolation. Use the in-memory adapters for local tests; implement durable stores and a real container/microVM sandbox before accepting untrusted workloads.

See ARCHITECTURE.md, SECURITY.md, and ROADMAP.md.