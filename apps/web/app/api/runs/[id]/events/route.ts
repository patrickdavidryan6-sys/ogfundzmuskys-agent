import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RUNTIME_URL = process.env.MUSKY_RUNTIME_URL ?? "http://127.0.0.1:8765";
const authHeaders = process.env.MUSKY_AGENT_API_TOKEN ? { Authorization: `Bearer ${process.env.MUSKY_AGENT_API_TOKEN}` } : {};

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Invalid run ID" }, { status: 400 });
  try {
    const response = await fetch(`${RUNTIME_URL}/api/runs/${id}/events`, { cache: "no-store", headers: authHeaders });
    return new NextResponse(await response.text(), {
      status: response.status,
      headers: { "content-type": "application/json", "cache-control": "no-store" }
    });
  } catch {
    return NextResponse.json({ error: "Runtime offline" }, { status: 503 });
  }
}
