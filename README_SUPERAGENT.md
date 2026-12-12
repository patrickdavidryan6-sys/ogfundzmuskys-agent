# MUSKY AI — SuperAgent Harness

This repository contains an Eve-powered agent and creative studio. The SuperAgent foundation adds specialist subagents and explicit architecture and task/gateway contracts for long-running, multi-stage work.

## Existing runtime

- Eve durable sessions and event streams
- Next.js application
- Root agent in `agent/agent.ts`
- Creative image studio under `public/studio/`

## New SuperAgent foundation

- `docs/SUPERAGENT_ARCHITECTURE.md` — runtime mapping, long-horizon lifecycle, memory boundaries, sandbox security, governance, and rollout.
- `docs/TASK_AND_GATEWAY_CONTRACT.md` — typed task/checkpoint and normalized gateway message contracts.
- `agent/skills/long-horizon-task/SKILL.md` — repeatable execution procedure.
- `agent/subagents/researcher/` — evidence-led research specialist.
- `agent/subagents/coder/` — bounded implementation specialist.
- `agent/subagents/creative/` — media and design brief specialist.
- `agent/subagents/reviewer/` — independent quality and safety review.

## Important implementation notes

This commit establishes the architecture and Eve-native agent definitions. It does not configure a production sandbox provider, an external durable task database, long-term memory provider, or third-party messaging credentials. Those integrations must be configured and tested for the target deployment.

Start locally:

```sh
pnpm install
pnpm dev
```

Run checks:

```sh
pnpm typecheck
pnpm build
```

Review `AGENTS.md` and the Eve documentation before adding workflow tools, sandbox overrides, memory providers, or channel adapters. Do not use host execution as an isolation boundary for untrusted code. Require approval for deployment and external side effects.
