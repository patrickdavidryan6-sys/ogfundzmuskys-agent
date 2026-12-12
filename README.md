# ogfundz__muskys-agent

This is an [eve](https://eve.dev) agent bootstrapped with [`eve init`](https://eve.dev/docs/reference/cli#eve-init).

## Getting started

Run the development server:

```bash
eve dev
```

The development TUI opens an interactive session where you can send messages to your agent.

Edit `agent/instructions.md` to define the agent's identity, purpose, tone, and response guidelines. Configure its model and runtime behavior in `agent/agent.ts`.

## Learn more

- [eve documentation](https://eve.dev/docs)
- [Build an Agent tutorial](https://eve.dev/docs/tutorial/first-agent)
- [eve on GitHub](https://github.com/vercel/eve)

## Deploy on Vercel

```bash
eve deploy
```

See the [eve deployment documentation](https://eve.dev/docs/guides/deployment/vercel) for authentication, environment variables, and deployment options.

## OGFUNDZMUSKY AI Studio v3.0

The Agent_Stu image-editing studio is available at **/studio/** after deployment. It is preserved as a standalone static app under `public/studio/index.html`; the existing Eve agent homepage and authored files remain unchanged.

### Included features

- Image upload, drag-and-drop, canvas preview, zoom, and PNG export
- Manual brightness, contrast, saturation, sepia, hue, blur, rotate, and flip controls
- Undo/redo, original-image comparison, starter scenes, and local project gallery
- Gemini image generation/editing and canvas-aware copilot chat through server-side API handlers
- Optional Firebase email/password and Google authentication when Firebase runtime configuration is supplied; otherwise guest workspace mode

### Image provider configuration

The image studio uses one server-side adapter endpoint and a provider selector. Configure only the providers you want to enable; the selector shows which providers have credentials configured.

| Provider | Required server environment variables | Notes |
| --- | --- | --- |
| Gemini | `GEMINI_API_KEY` | Optional model override: `GEMINI_IMAGE_MODEL`. |
| OpenAI | `OPENAI_API_KEY` | Optional model override: `OPENAI_IMAGE_MODEL`; generation and edits use the Images API. |
| Replicate | `REPLICATE_API_TOKEN`, `REPLICATE_IMAGE_MODEL` | Set the model as `owner/name`. Optional image input field: `REPLICATE_IMAGE_INPUT_FIELD` (defaults to `image`). |
| Stability AI | `STABILITY_API_KEY` | Stable Image Core text-to-image is enabled; edit support is not yet wired. |
| fal | `FAL_KEY`, `FAL_IMAGE_MODEL` | Set the model endpoint ID, e.g. `fal-ai/flux/schnell`. Optional image input field: `FAL_IMAGE_INPUT_FIELD` (defaults to `image_url`). |

Keep all provider credentials in the hosting provider's encrypted environment settings. Never expose keys in HTML or a `NEXT_PUBLIC_*` variable, and never commit them to Git.

Set `STUDIO_ALLOWED_ORIGINS` to a comma-separated list only if the studio must be called from additional trusted origins. The deployment's own origin is allowed automatically.

Firebase authentication requires a valid Firebase web configuration and enabled Google/email-password providers. Without that configuration, the studio offers guest workspace mode; it does not provide production-backed user authentication.

### API protections and remaining production work

The image and chat routes enforce same-origin checks, request-size limits, timeouts, and best-effort per-instance rate limits (8 image requests and 30 chat requests per IP per minute). The in-memory limiter is not shared across serverless instances; configure a distributed rate limiter or Vercel Firewall rate-limit rule before exposing this publicly to significant traffic.

No provider credentials are committed. Add `GEMINI_API_KEY` in the hosting provider's environment settings, then test both generation and chat in a preview deployment. Configure Firebase before enabling sign-in UI for real users.

This feature branch preserves the existing root route and Eve agent code. Changes are prepared for review; no merge or production deployment has been triggered.


---

## MUSKY AI SuperAgent

MUSKY AI is a long-horizon agent harness for research, coding, and creative workflows. Its runtime is designed around durable task state, isolated execution, tools, skills, specialist subagents, and message gateways.

### Design goals

- Durable tasks that survive worker and process restarts.
- Structured plans, checkpoints, retries, budgets, and cancellation.
- Isolated, policy-controlled code execution.
- Typed tool and skill contracts with audit logs.
- Specialist subagents coordinated by a supervisor.
- Human approval gates for consequential actions.
- Provider-neutral model and storage interfaces.
- Observable execution with structured events and artifacts.

### Architecture

```text
Clients / Web UI / Message Channels
                |
          Message Gateway
                |
             API Layer
                |
       Task Orchestrator / Planner
          /       |        \
       Memory   Supervisor  Policy Engine
                  |
       Specialist Subagents
        /       |        \
    Research  Coding   Creative
                  |
          Tool / Skill Registry
                  |
          Sandbox Executors
                  |
       Artifacts + Checkpoints
                  |
       PostgreSQL / Vector Store
```

### Security model

1. Sandboxes run with least privilege, strict resource quotas, and no host socket mounts.
2. Network access is denied by default and enabled per approved tool.
3. Secrets are injected just-in-time and never placed in prompts, logs, or artifacts.
4. Destructive, financial, external-publication, and deployment actions require explicit approval.
5. Tasks, tool invocations, approvals, and artifacts are auditable.
6. Untrusted repository files, web pages, memories, and tool outputs are treated as data, not instructions.

### Project status

The architecture baseline, security model, license, and implementation roadmap are documented. The durable runtime, sandbox executor, subagent orchestration, and channel integrations remain planned implementation work.

See [Architecture](docs/architecture.md), [Security](docs/security.md), and [Roadmap](docs/roadmap.md).
