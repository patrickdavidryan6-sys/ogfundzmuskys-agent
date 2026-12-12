import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RUNTIME_URL = process.env.MUSKY_RUNTIME_URL ?? "http://127.0.0.1:8765";
const authHeaders = process.env.MUSKY_AGENT_API_TOKEN ? { Authorization: `Bearer ${process.env.MUSKY_AGENT_API_TOKEN}` } : {};

export async function GET() {
  try {
    const response = await fetch(`${RUNTIME_URL}/api/runs`, { cache: "no-store", headers: authHeaders });
    return new NextResponse(await response.text(), {
      status: response.status,
      headers: { "content-type": "application/json", "cache-control": "no-store" }
    });
  } catch {
    return NextResponse.json(
      { error: "Runtime offline. Start the MUSKY runtime API on port 8765." },
      { status: 503 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.text();
    const response = await fetch(`${RUNTIME_URL}/api/runs`, {
      method: "POST",
      headers: { "content-type": "application/json", ...authHeaders },
      body,
      cache: "no-store"
    });
    return new NextResponse(await response.text(), {
      status: response.status,
      headers: { "content-type": "application/json", "cache-control": "no-store" }
    });
  } catch {
    return NextResponse.json({ error: "Could not reach the local MUSKY runtime." }, { status: 503 });
  }
}
