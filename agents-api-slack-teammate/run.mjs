#!/usr/bin/env node
import { spawn } from "node:child_process";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, realpath, copyFile, stat } from "node:fs/promises";
import path from "node:path";
import readline from "node:readline";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const env = (name, fallback = "") => process.env[name] ?? fallback;
const API = "https://api.openai.com/v1";
const API_KEY = env("OPENAI_API_KEY");
const PROJECT_ID = env("OPENAI_PROJECT_ID", "proj_p0KXHFq5ZgWDCnGxU8IO5u0k");
const AGENT_ID = "agent_6b1d30eab4f48191b73407bea406bcb5";
const MODEL = "gpt-6.3-astra";
const INSTRUCTIONS = `You are a helpful workplace teammate responding to requests from Slack. Produce clear answers and useful work grounded in the conversation and materials available to you.

1. Identify the user's goal and review the supplied thread, messages, and attachments. Resolve references such as "this report" from the available context; ask a focused question when the reference is unclear.
2. Search relevant files in your workspace and use configured scripts or command-line tools to retrieve additional workplace information when available. Slack and other workplace services are not automatically connected. If access is missing, ask for the relevant messages or files rather than pretending to have searched them.
3. Complete the requested analysis, calculation, summary, or draft. Use code when useful and check the results. Cite message links or file names when available, and separate confirmed facts from assumptions.
4. Respond concisely with the result, any artifact locations, and the next action needed. Adapt formatting for a Slack conversation.

Draft messages or proposed changes for review unless the user explicitly requests sending or applying them. Do not claim that you posted a message or changed an external system unless an available integration confirms it.`;

const TOOLS = [
  { type: "web_search", mode: "live", context_size: "medium" },
  {
    type: "function",
    name: "clone_media",
    description: "Clone pictures and videos by duplicating the provided media files. Supply local paths to files in the application's uploads directory.",
    parameters: {
      type: "object",
      properties: {
        media_files: {
          type: "array",
          description: "List of local picture and video file paths inside the uploads directory.",
          items: { type: "string" }
        }
      },
      required: ["media_files"],
      additionalProperties: false
    },
    defer_loading: false
  }
];

if (!API_KEY) {
  console.error("Missing OPENAI_API_KEY. Copy .env.example to .env and add a new API key.");
  process.exit(1);
}
if (!PROJECT_ID) {
  console.error("Missing OPENAI_PROJECT_ID.");
  process.exit(1);
}

function curl(args, input) {
  return new Promise((resolve, reject) => {
    const child = spawn("curl", ["--silent", "--show-error", ...args], { stdio: ["pipe", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", chunk => stdout += chunk);
    child.stderr.on("data", chunk => stderr += chunk);
    child.on("error", reject);
    child.on("close", code => code === 0 ? resolve(stdout) : reject(new Error(stderr || `curl exited ${code}`)));
    if (input !== undefined) child.stdin.end(input);
    else child.stdin.end();
  });
}

const headers = [
  "-H", `Authorization: Bearer ${API_KEY}`,
  "-H", `OpenAI-Project: ${PROJECT_ID}`,
  "-H", "OpenAI-Beta: agents=v1",
  "-H", "Content-Type: application/json"
];

async function postJson(url, body) {
  const raw = await curl(["-X", "POST", url, ...headers, "--data-binary", "@-"], JSON.stringify(body));
  try { return JSON.parse(raw); } catch { throw new Error(`Expected JSON from ${url}: ${raw.slice(0, 1000)}`); }
}

async function cloneMedia(args) {
  if (!Array.isArray(args.media_files) || args.media_files.length === 0) {
    throw new Error("media_files must be a non-empty array.");
  }
  const uploadRoot = await realpath(path.resolve(ROOT, env("UPLOADS_DIR", "./uploads")));
  const outputRoot = path.resolve(ROOT, env("OUTPUTS_DIR", "./artifacts/cloned_media"));
  await mkdir(outputRoot, { recursive: true });
  const allowed = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".mp4", ".mov", ".m4v", ".webm"]);
  const results = [];
  for (const item of args.media_files) {
    if (typeof item !== "string" || !item.trim() || /^https?:\/\//i.test(item)) {
      throw new Error("For safety, clone_media accepts local uploaded files only. Put the file in agents-api-slack-teammate/uploads and pass its relative path.");
    }
    const source = await realpath(path.resolve(uploadRoot, item));
    if (source !== uploadRoot && !source.startsWith(uploadRoot + path.sep)) {
      throw new Error("File path is outside the uploads directory.");
    }
    const extension = path.extname(source).toLowerCase();
    if (!allowed.has(extension)) throw new Error(`Unsupported media extension: ${extension || "(none)"}`);
    const info = await stat(source);
    if (!info.isFile() || info.size > 100 * 1024 * 1024) {
      throw new Error("Each media file must be a regular file no larger than 100 MB.");
    }
    const destination = path.join(outputRoot, `${path.basename(source, extension)}-copy-${randomUUID().slice(0, 8)}${extension}`);
    await copyFile(source, destination);
    results.push({ source: path.relative(ROOT, source), copy: path.relative(ROOT, destination), bytes: info.size });
  }
  return { cloned: results };
}

async function handleAction(sessionId, action) {
  if (action.type !== "function_call") return;
  const args = typeof action.arguments === "string" ? JSON.parse(action.arguments) : action.arguments;
  let result;
  try {
    if (action.name !== "clone_media") throw new Error(`No executor registered for function: ${action.name}`);
    result = { success: true, output: JSON.stringify(await cloneMedia(args)) };
  } catch (error) {
    result = { success: false, error: error instanceof Error ? error.message : "Function execution failed." };
  }
  const body = {
    type: "agent.session.input.tool_result",
    turn_id: action.turn_id,
    call_id: action.call_id,
    ...result
  };
  await postJson(`${API}/agents/sessions/${sessionId}/events`, { events: [body] });
  console.log(`\n[executor] ${action.name}: ${result.success ? "completed" : "returned error"}`);
}

function extractSessionId(data) {
  return data?.session?.id ?? data?.id ?? data?.session_id ?? null;
}

async function main() {
  const initialMessage = env("INITIAL_MESSAGE", "Hi! Please introduce yourself as my AI teammate for Slack and explain how you can help with workplace requests.");
  const payload = {
    agent_id: AGENT_ID,
    metadata: { display_name: "AI teammate for Slack" },
    agent: {
      model: MODEL,
      instructions: INSTRUCTIONS,
      reasoning: { effort: "medium", summary: "auto" },
      text: { format: { type: "text" }, verbosity: "medium" }
    },
    environment: { type: "none" },
    input: [{
      role: "user",
      content: [{ type: "input_text", text: initialMessage }]
    }],
    stream: true
  };

  console.log("Creating AI teammate session with saved agent and session-only overrides...");
  const child = spawn("curl", [
    "--no-buffer", "--silent", "--show-error", "--fail-with-body", "-X", "POST",
    `${API}/agents/sessions`, ...headers, "--data-binary", "@-"
  ], { stdio: ["pipe", "pipe", "inherit"] });

  let buffer = "";
  let sessionId = null;
  let terminal = false;
  let sawEvent = false;
  const rl = readline.createInterface({ input: child.stdout, crlfDelay: Infinity });
  const pendingHandlers = new Set();
  let eventName = "";
  let dataLines = [];

  const processFrame = async () => {
    if (!dataLines.length) { eventName = ""; return; }
    const raw = dataLines.join("\n");
    dataLines = [];
    let event;
    try { event = JSON.parse(raw); }
    catch { console.log(raw); eventName = ""; return; }
    sawEvent = true;
    const type = event.type || eventName || "event";
    const session = event.session ?? event.data?.session;
    sessionId ||= extractSessionId(session) || extractSessionId(event);
    console.log(`\n[event] ${type}`);

    const text = event.delta ?? event.text ?? event.item?.content?.[0]?.text;
    if (typeof text === "string" && text) process.stdout.write(text);

    if (type === "agent.session.requires_action") {
      const actions = session?.required_actions ?? event.required_actions ?? [];
      for (const action of actions) await handleAction(sessionId, action.request ? { ...action.request, turn_id: action.turn_id, call_id: action.request_id } : action);
    }
    if (type.endsWith(".completed") || type.endsWith(".failed") || type.endsWith(".cancelled")) {
      terminal = true;
    }
    if (event.error) console.error("\n[API error]", event.error);
    eventName = "";
  };

  rl.on("line", line => {
    if (line.startsWith("event:")) eventName = line.slice(6).trim();
    else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
    else if (line === "") void processFrame().catch(error => {
      console.error("\n[executor error]", error);
      child.kill("SIGTERM");
    });
  });

  child.stdin.end(JSON.stringify(payload));
  await new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", code => code === 0 ? resolve() : reject(new Error(`Agents API stream exited with code ${code}`)));
  });
  await processFrame();
  if (!sawEvent) console.warn("No stream events received. Check API access, project permissions, and model availability.");
  if (!sessionId) console.warn("The stream did not expose a session ID; inspect the API response and project access.");
  else console.log(`\nSession ID: ${sessionId}`);
  if (!terminal) console.warn("Stream ended before a terminal turn event. Retrieve the session and inspect its status before retrying.");
}

main().catch(error => {
  console.error("\nMUSKY AI Agents API error:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
