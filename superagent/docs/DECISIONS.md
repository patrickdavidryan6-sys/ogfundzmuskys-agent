# Architecture decision record

## Initial decisions

1. **Additive integration:** implement under `superagent/` in the existing `ogfundzmuskys-agent` project. Do not replace the current Eve agent or image studio.
2. **Durable execution:** orchestration is a persisted state machine; no multi-hour task runs inside a single HTTP request.
3. **Human approval:** research and local coding can proceed within policy; deployment and sensitive side effects require exact-action approval.
4. **Provider neutrality:** sandbox, model, memory, queue, and gateway are adapters.
5. **Typed contracts:** run/task/event/tool contracts are explicit and versionable.
6. **Least privilege:** agent roles receive only task-specific tools and scoped memory.
