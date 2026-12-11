import { guardStudioRequest, readJsonBody } from "../_lib/guard";

export const runtime = "nodejs";
const MAX_BODY_BYTES = 15 * 1024 * 1024;
const PROVIDERS = ["gemini", "openai", "replicate", "stability", "fal"] as const;
type Provider = (typeof PROVIDERS)[number];
type Input = { provider?: Provider; mode?: "generate" | "edit"; prompt?: string; imageDataUrl?: string };

function config() {
  return {
    gemini: { configured: Boolean(process.env.GEMINI_API_KEY), supportsEdit: true, model: process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image" },
    openai: { configured: Boolean(process.env.OPENAI_API_KEY), supportsEdit: true, model: process.env.OPENAI_IMAGE_MODEL || "gpt-image-2.5-flare" },
    replicate: { configured: Boolean(process.env.REPLICATE_API_TOKEN && process.env.REPLICATE_IMAGE_MODEL), supportsEdit: true, model: process.env.REPLICATE_IMAGE_MODEL || "" },
    stability: { configured: Boolean(process.env.STABILITY_API_KEY), supportsEdit: false, model: "stable-image-core" },
    fal: { configured: Boolean(process.env.FAL_KEY && process.env.FAL_IMAGE_MODEL), supportsEdit: true, model: process.env.FAL_IMAGE_MODEL || "" },
  };
}

export async function GET() {
  const providers = config();
  return Response.json({ providers: PROVIDERS.map((id) => ({ id, ...providers[id] })) }, { headers: { "Cache-Control": "no-store" } });
}

function parseImage(value: string) {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(value);
  if (!match) throw new Error("Upload a PNG, JPEG or WebP image.");
  return { mimeType: match[1], bytes: Buffer.from(match[2], "base64") };
}

async function upstreamError(response: Response, fallback: string) {
  const body = await response.json().catch(() => ({}));
  return body?.error?.message || (Array.isArray(body?.errors) ? body.errors.join(" ") : "") || body?.detail || fallback;
}

async function providerImage(url: string) {
  const parsed = new URL(url);
  const allowed = ["replicate.delivery", "fal.media", "fal.ai"];
  if (parsed.protocol !== "https:" || !allowed.some((domain) => parsed.hostname === domain || parsed.hostname.endsWith("." + domain))) {
    throw new Error("The provider returned an unsupported image URL.");
  }
  const response = await fetch(parsed, { signal: AbortSignal.timeout(30_000), cache: "no-store" });
  if (!response.ok) throw new Error("Could not download the generated image.");
  const mimeType = response.headers.get("content-type")?.split(";")[0] || "image/png";
  if (!mimeType.startsWith("image/")) throw new Error("The provider returned a non-image result.");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.byteLength > 20 * 1024 * 1024) throw new Error("The generated image is too large.");
  return { mimeType, data: bytes.toString("base64") };
}

async function runGemini(input: Input) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("Gemini is not configured. Add GEMINI_API_KEY to the server environment.");
  const model = process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image";
  const parts: any[] = [{ text: input.mode === "edit" ? "Edit this image: " + input.prompt : input.prompt }];
  if (input.mode === "edit" && input.imageDataUrl) {
    const image = parseImage(input.imageDataUrl);
    parts.push({ inlineData: { mimeType: image.mimeType, data: image.bytes.toString("base64") } });
  }
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent?key=" + encodeURIComponent(key), {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: { responseModalities: ["TEXT", "IMAGE"] } }),
    signal: AbortSignal.timeout(90_000), cache: "no-store",
  });
  if (!response.ok) throw new Error(await upstreamError(response, "Gemini rejected the image request."));
  const data = await response.json();
  const part = data?.candidates?.[0]?.content?.parts?.find((item: any) => item?.inlineData?.data);
  if (!part) throw new Error("Gemini returned no image.");
  return { provider: "gemini", model, image: { mimeType: part.inlineData.mimeType || "image/png", data: part.inlineData.data } };
}

async function runOpenAI(input: Input) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OpenAI is not configured. Add OPENAI_API_KEY to the server environment.");
  const model = process.env.OPENAI_IMAGE_MODEL || "gpt-image-2.5-flare";
  let response: Response;
  if (input.mode === "edit") {
    if (!input.imageDataUrl) throw new Error("Upload an image before editing.");
    const image = parseImage(input.imageDataUrl);
    const form = new FormData();
    form.set("model", model);
    form.set("prompt", input.prompt || "");
    form.set("image", new Blob([image.bytes], { type: image.mimeType }), "source." + image.mimeType.split("/")[1]);
    form.set("size", "1024x1024");
    form.set("quality", "high");
    form.set("output_format", "png");
    response = await fetch("https://api.openai.com/v1/images/edits", { method: "POST", headers: { Authorization: "Bearer " + key }, body: form, signal: AbortSignal.timeout(120_000), cache: "no-store" });
  } else {
    response = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({ model, prompt: input.prompt, size: "1024x1024", quality: "high", output_format: "png", n: 1 }),
      signal: AbortSignal.timeout(120_000), cache: "no-store",
    });
  }
  if (!response.ok) throw new Error(await upstreamError(response, "OpenAI rejected the image request."));
  const data = await response.json();
  const first = data?.data?.[0];
  if (first?.b64_json) return { provider: "openai", model, image: { mimeType: "image/png", data: first.b64_json } };
  if (first?.url) return { provider: "openai", model, image: await providerImage(first.url) };
  throw new Error("OpenAI returned no image.");
}

async function runStability(input: Input) {
  const key = process.env.STABILITY_API_KEY;
  if (!key) throw new Error("Stability AI is not configured. Add STABILITY_API_KEY to the server environment.");
  if (input.mode === "edit") throw new Error("Stability AI image generation is enabled; editing support is not configured yet.");
  const form = new FormData();
  form.set("prompt", input.prompt || "");
  form.set("output_format", "png");
  const response = await fetch("https://api.stability.ai/v2beta/stable-image/generate/core", {
    method: "POST", headers: { Authorization: "Bearer " + key, Accept: "image/*" },
    body: form, signal: AbortSignal.timeout(120_000), cache: "no-store",
  });
  if (!response.ok) throw new Error(await upstreamError(response, "Stability AI rejected the image request."));
  const bytes = Buffer.from(await response.arrayBuffer());
  return { provider: "stability", model: "stable-image-core", image: { mimeType: response.headers.get("content-type") || "image/png", data: bytes.toString("base64") } };
}

async function runReplicate(input: Input) {
  const token = process.env.REPLICATE_API_TOKEN;
  const model = process.env.REPLICATE_IMAGE_MODEL;
  if (!token || !model) throw new Error("Replicate needs REPLICATE_API_TOKEN and REPLICATE_IMAGE_MODEL.");
  const [owner, name] = model.split("/");
  if (!owner || !name || model.split("/").length !== 2) throw new Error("REPLICATE_IMAGE_MODEL must use owner/name format.");
  const modelInput: Record<string, unknown> = { prompt: input.prompt };
  if (input.mode === "edit") {
    if (!input.imageDataUrl) throw new Error("Upload an image before editing.");
    modelInput[process.env.REPLICATE_IMAGE_INPUT_FIELD || "image"] = input.imageDataUrl;
  }
  const response = await fetch("https://api.replicate.com/v1/models/" + encodeURIComponent(owner) + "/" + encodeURIComponent(name) + "/predictions", {
    method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json", Prefer: "wait=60" },
    body: JSON.stringify({ input: modelInput }), signal: AbortSignal.timeout(70_000), cache: "no-store",
  });
  if (!response.ok) throw new Error(await upstreamError(response, "Replicate rejected the image request."));
  let prediction = await response.json();
  const deadline = Date.now() + 55_000;
  while (["starting", "processing"].includes(prediction.status) && prediction.urls?.get && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const poll = await fetch(prediction.urls.get, { headers: { Authorization: "Bearer " + token }, signal: AbortSignal.timeout(15_000), cache: "no-store" });
    if (!poll.ok) throw new Error("Could not check Replicate prediction status.");
    prediction = await poll.json();
  }
  if (prediction.status !== "succeeded") throw new Error(prediction.error || "Replicate did not finish in time.");
  const output = Array.isArray(prediction.output) ? prediction.output[0] : prediction.output;
  if (typeof output !== "string") throw new Error("Replicate returned no image URL.");
  return { provider: "replicate", model, image: await providerImage(output) };
}

async function runFal(input: Input) {
  const key = process.env.FAL_KEY;
  const model = process.env.FAL_IMAGE_MODEL;
  if (!key || !model) throw new Error("fal needs FAL_KEY and FAL_IMAGE_MODEL.");
  const modelInput: Record<string, unknown> = { prompt: input.prompt };
  if (input.mode === "edit") {
    if (!input.imageDataUrl) throw new Error("Upload an image before editing.");
    modelInput[process.env.FAL_IMAGE_INPUT_FIELD || "image_url"] = input.imageDataUrl;
  }
  const submit = await fetch("https://queue.fal.run/" + model, {
    method: "POST", headers: { Authorization: "Key " + key, "Content-Type": "application/json" },
    body: JSON.stringify(modelInput), signal: AbortSignal.timeout(30_000), cache: "no-store",
  });
  if (!submit.ok) throw new Error(await upstreamError(submit, "fal rejected the image request."));
  const queued = await submit.json();
  if (!queued.status_url || !queued.response_url) throw new Error("fal did not return queue tracking URLs.");
  const deadline = Date.now() + 90_000;
  let status = "IN_QUEUE";
  while (status !== "COMPLETED" && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const poll = await fetch(queued.status_url, { headers: { Authorization: "Key " + key }, signal: AbortSignal.timeout(15_000), cache: "no-store" });
    if (!poll.ok) throw new Error("Could not check fal request status.");
    const state = await poll.json();
    status = state.status;
    if (status === "FAILED") throw new Error(state.error || "fal could not generate the image.");
  }
  if (status !== "COMPLETED") throw new Error("fal is still processing. Please try again shortly.");
  const resultResponse = await fetch(queued.response_url, { headers: { Authorization: "Key " + key }, signal: AbortSignal.timeout(30_000), cache: "no-store" });
  if (!resultResponse.ok) throw new Error("fal completed the request but the result could not be retrieved.");
  const result = await resultResponse.json();
  const url = result?.images?.[0]?.url || result?.image?.url || (typeof result?.output === "string" ? result.output : null);
  if (typeof url !== "string") throw new Error("fal returned no image URL.");
  return { provider: "fal", model, image: await providerImage(url) };
}

export async function POST(request: Request) {
  const blocked = guardStudioRequest(request, "image", MAX_BODY_BYTES, 8, 60_000);
  if (blocked) return blocked;
  const body = await readJsonBody<Input>(request, MAX_BODY_BYTES);
  if (body instanceof Response) return body;
  const provider = body.provider;
  const mode = body.mode;
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!provider || !PROVIDERS.includes(provider)) return Response.json({ error: "Choose a supported image provider." }, { status: 400 });
  if (mode !== "generate" && mode !== "edit") return Response.json({ error: "Choose generate or edit mode." }, { status: 400 });
  if (!prompt || prompt.length > 8000) return Response.json({ error: "Enter a prompt between 1 and 8,000 characters." }, { status: 400 });
  if (mode === "edit" && !body.imageDataUrl) return Response.json({ error: "Upload an image before editing." }, { status: 400 });

  try {
    const result = provider === "gemini" ? await runGemini({ ...body, mode, prompt })
      : provider === "openai" ? await runOpenAI({ ...body, mode, prompt })
      : provider === "stability" ? await runStability({ ...body, mode, prompt })
      : provider === "replicate" ? await runReplicate({ ...body, mode, prompt })
      : await runFal({ ...body, mode, prompt });
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Image generation failed. Please try again.";
    const status = /not configured|needs REPLICATE|needs FAL/i.test(message) ? 503
      : /upload|choose|enter|editing support/i.test(message) ? 400
      : /too many|rate/i.test(message) ? 429 : 502;
    return Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
  }
}
