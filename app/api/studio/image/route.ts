import { guardStudioRequest, readJsonBody } from "../_lib/guard";

export const runtime = "nodejs";

const MODEL = process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image";
const MAX_BODY_BYTES = 15 * 1024 * 1024;

export async function POST(request: Request) {
  const blocked = guardStudioRequest(request, "image", MAX_BODY_BYTES, 8, 60_000);
  if (blocked) return blocked;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "AI service is not configured. Add GEMINI_API_KEY to the deployment environment." }, { status: 503 });
  }

  const body = await readJsonBody<{ payload?: unknown }>(request, MAX_BODY_BYTES);
  if (body instanceof Response) return body;
  if (!body.payload || typeof body.payload !== "object" || Array.isArray(body.payload)) {
    return Response.json({ error: "A valid Gemini request payload is required." }, { status: 400 });
  }

  try {
    const upstream = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body.payload),
        signal: AbortSignal.timeout(90_000),
        cache: "no-store",
      },
    );
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const message = typeof data?.error?.message === "string" ? data.error.message : "The AI provider rejected the request.";
      return Response.json({ error: message }, { status: upstream.status === 429 ? 429 : 502 });
    }
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error && error.name === "TimeoutError"
      ? "The AI request timed out. Please try again."
      : "Could not reach the AI provider. Please try again later.";
    return Response.json({ error: message }, { status: 502 });
  }
}
