# AI teammate for Slack — Agents API HTTP sample

Runnable command-line application using the OpenAI Agents API directly over HTTP with `curl`. It reuses the saved agent definition and applies the requested model, instructions, reasoning, and text settings as **session-only overrides**.

## Configuration

Requirements: Node.js 20+, `curl`, and an OpenAI project API key with Agents API access.

From this directory:

```bash
cp .env.example .env
```

Edit `.env` and set a fresh project-scoped API key:

```dotenv
OPENAI_API_KEY=your_new_project_api_key
OPENAI_PROJECT_ID=proj_p0KXHFq5ZgWDCnGxU8IO5u0k
```

Do not reuse any API key pasted into chat. Revoke exposed keys and create a replacement in the OpenAI Platform. Never commit `.env`.

Load environment variables before running:

**macOS/Linux**
```bash
set -a
. ./.env
set +a
npm run check
npm start
```

**Windows PowerShell**
```powershell
Get-Content .env | ForEach-Object {
  if ($_ -match '^\s*([^#][^=]*)=(.*)$') {
    [Environment]::SetEnvironmentVariable($matches[1].Trim(), $matches[2].Trim(), 'Process')
  }
}
npm run check
npm start
```

The app uses the Agents API session endpoint and streams the initial turn over SSE. It prints event names and assistant text deltas. It reports terminal completion/failure/cancellation events.

## Session configuration

- Saved agent: `agent_6b1d30eab4f48191b73407bea406bcb5`
- Project: `proj_p0KXHFq5ZgWDCnGxU8IO5u0k`
- Display name: AI teammate for Slack (the saved definition remains the source of truth for other settings)
- Session overrides: `gpt-6.3-astra`, supplied workplace instructions, medium reasoning, auto reasoning summary, text output, medium verbosity. The API treats the supplied `instructions` as additional session instructions appended to the saved agent's base instructions; it does not erase the saved base instructions.
- Environment: `none`. This is suitable because this agent uses web search and an app-hosted function tool, and does not need shell execution or workspace files in an agent sandbox. The app itself is the function executor.
- Saved tools and multi-agent settings are intentionally not sent in the override object. The API copies them from the saved agent.

## Function executor: clone_media

The application registers an executor for the saved `clone_media` function. To clone local media:

1. Copy image/video files into `uploads/`.
2. Ask the agent to clone the relative file path, such as `sample.png`.
3. The executor copies the file into `artifacts/cloned_media/` and returns the output path to the agent.

For safety, the executor rejects URLs, path traversal, unsupported extensions, and files larger than 100 MB. It only copies local files; it does not perform face/voice identity replication or download arbitrary remote URLs.

## HTTP flow

The app uses `curl` to:

1. `POST /v1/agents/sessions` with `agent_id`, session overrides, `environment: { type: "none" }`, initial input, and `stream: true`.
2. Consume the session's server-sent event stream.
3. Handle `agent.session.requires_action` by executing each pending `function_call` and POSTing `agent.session.input.tool_result` to the session events endpoint with the matching `turn_id` and `call_id`.

The saved agent's other settings are preserved because the session request does not replace its tools or multi-agent configuration.

## Important setup notes

- The project ID is sent with the `OpenAI-Project` header. The API key must belong to, or have access to, that project.
- Confirm the saved agent exists in this project and that the project has Agents API access.
- The requested model `gpt-6.3-astra` must be enabled for the project. If session creation returns a model-access error, enable access or select an available supported model in the override.
- Slack is not connected by this sample. The saved agent's instructions correctly say it must not pretend to search Slack unless a Slack tool/MCP connection is configured.
- Web search availability depends on project/model support and the saved agent's tool configuration.
- Do not retry session creation blindly after a stream interruption; retrieve the session and inspect its status first to avoid duplicate turns.

## API documentation

- https://developers.openai.com/api/docs/guides/agents-api/overview
- https://developers.openai.com/api/docs/guides/agents-api/sessions
- https://developers.openai.com/api/docs/guides/agents-api/tools/functions
