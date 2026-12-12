# MUSKY AI — Web + Windows Desktop Workspace

MUSKY AI combines a local-first SuperAgent runtime with a responsive Next.js workspace and an Electron desktop shell.

## Current implementation

- Python 3.11+ runtime with SQLite persistence, ordered task execution, worker lease recovery, events, cancellation, and manual approval gates.
- Local HTTP API bound to loopback at `127.0.0.1:8765`.
- ChatGPT-style Next.js conversation interface powered by the OpenAI Responses API.
- HeyGen Video text-to-video integration with asynchronous status polling and inline playback.
- Local task history, runtime API, and responsive Electron desktop shell.
- Electron desktop shell that opens the same workspace at `127.0.0.1:3000`.
- Optional bearer authentication for the local runtime API.

The OpenAI chat route calls the Responses API. HeyGen video generation uses the HeyGen Video API (`heygen-video-1`, text-to-video). Both credentials stay server-side. The first HeyGen integration does not yet cover avatar-presenter videos, image uploads, or a production sandbox. The runtime still does not dispatch specialist agents or execute arbitrary shell commands.

## Requirements

- Windows 11, macOS, or Linux
- Python 3.11+
- Node.js 20.9+ and npm

## Start on Windows 11

Open PowerShell in the repository root.

**Terminal 1 — install and start the runtime API**

```powershell
cd superagent\runtime
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -e .
musky-agent-api --host 127.0.0.1 --port 8765
```

**Terminal 2 — install and start the web workspace**

```powershell
# From the repository root
npm install
npm run dev
```

Open http://127.0.0.1:3000.

**Terminal 3 — open the Windows desktop shell**

```powershell
npm run desktop
```

The Electron shell loads the same local web workspace. Keep the runtime API and Next.js server running while using the desktop shell.

## Configure AI providers

Create `apps/web/.env.local` from `apps/web/.env.example` and add credentials on the server only:

```dotenv
OPENAI_API_KEY=your_openai_api_key
OPENAI_MODEL=gpt-6.2-astra
HEYGEN_API_KEY=your_heygen_api_key
```

Get an OpenAI API key from [OpenAI API keys](https://platform.openai.com/api-keys) and a HeyGen API key from [HeyGen developer settings](https://app.heygen.com/settings/api). Never commit `.env.local`, send keys in chat, or expose them through `NEXT_PUBLIC_*` variables. API usage may incur charges. Chat uses OpenAI Responses; HeyGen video generation starts only when you switch to **Video · HeyGen** and submit a prompt. The first video mode creates 5–15 second text-to-video clips at 768p. It does not automatically choose or impersonate an avatar.

## Secure the local API (optional)

Set the same token in both the runtime terminal and the Next.js terminal before starting each process:

```powershell
$env:MUSKY_AGENT_API_TOKEN = "replace-with-a-long-random-secret"
```

Alternatively, create `apps/web/.env.local` from `apps/web/.env.example` and set the token there for Next.js. The Next.js server forwards this token server-side. Do not put it in a `NEXT_PUBLIC_*` variable or browser code. The API refuses non-loopback binding unless a token is configured. A bearer token alone is not a substitute for TLS, rate limiting, or production network controls.

## Run tests

```powershell
cd superagent\runtime
.\.venv\Scripts\Activate.ps1
python -m unittest discover -s tests -t . -v
```

## Build the web application

```powershell
# From the repository root
npm install
npm run build
```

## Platform architecture

- **Web:** Next.js app in `apps/web`.
- **Windows desktop:** Electron shell in `apps/desktop`.
- **Runtime/API:** Python package in `superagent/runtime`.
- **Persistence:** SQLite local database; default file `musky-agent.db`.

For a hosted multi-user deployment, replace the loopback runtime connection with an authenticated remote API, PostgreSQL-backed tenant-scoped storage, managed secrets, rate limits, and isolated worker sandboxes. Do not expose the development API directly to the public internet.

## Next milestones

1. Durable PostgreSQL adapter and authenticated user sessions.
2. Extend OpenAI chat into structured planning and tool-routing with explicit approval records.
3. HeyGen avatar-presenter mode, user-selected avatars/voices, image-to-video uploads, and webhook callbacks.
4. Human approval inbox for specific tool actions.
5. Isolated sandbox provider and specialist worker dispatch.
6. Artifact storage, scoped memory, skills, and message gateway.
7. Desktop packaging and signed Windows installer.
