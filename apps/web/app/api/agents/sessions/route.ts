import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const API_URL = "https://api.openai.com/v1";

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  const projectId = process.env.OPENAI_PROJECT_ID;
  const agentId = process.env.OPENAI_AGENT_ID;
  if (!apiKey || !projectId || !agentId) {
    return NextResponse.json(
      { error: "Agents API is not configured. Set OPENAI_API_KEY, OPENAI_PROJECT_ID, and OPENAI_AGENT_ID in Vercel." },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const message = typeof body?.message === "string" ? body.message.trim() : "";
    if (!message || message.length > 12000) {
      return NextResponse.json({ error: "message must contain 1–12,000 characters." }, { status: 400 });
    }

    const upstream = await fetch(`${API_URL}/agents/sessions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "OpenAI-Project": projectId,
        "OpenAI-Beta": "agents=v1",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        agent_id: agentId,
        environment: { type: "none" },
        input: message,
        stream: true,
        metadata: { application: "MUSKY AI" }
      }),
      cache: "no-store",
      signal: request.signal
    });

    if (!upstream.ok) {
      const detail = await upstream.text();
      return NextResponse.json(
        { error: "OpenAI Agents API request failed.", detail: detail.slice(0, 2000) },
        { status: upstream.status }
      );
    }
    if (!upstream.body) {
      return NextResponse.json({ error: "Agents API returned no event stream." }, { status: 502 });
    }

    return new Response(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no"
      }
    });
  } catch {
    return NextResponse.json({ error: "Could not start the Agents API session." }, { status: 502 });
  }
}
