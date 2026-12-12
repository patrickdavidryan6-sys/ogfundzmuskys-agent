import { NextResponse } from "next/server";

export const runtime = "nodejs";

const RUNTIME_URL = process.env.MUSKY_RUNTIME_URL ?? "http://127.0.0.1:8765";
const authHeaders = new Headers();
if (process.env.MUSKY_AGENT_API_TOKEN) authHeaders.set("authorization", `Bearer ${process.env.MUSKY_AGENT_API_TOKEN}`);

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Invalid run ID" }, { status: 400 });
  try {
    const response = await fetch(`${RUNTIME_URL}/api/runs/${id}/cancel`, {
      method: "POST",
      headers: new Headers({ "content-type": "application/json", ...Object.fromEntries(authHeaders.entries()) }),
      body: "{}",
      cache: "no-store"
    });
    return new NextResponse(await response.text(), {
      status: response.status,
      headers: { "content-type": "application/json" }
    });
  } catch {
    return NextResponse.json({ error: "Runtime offline" }, { status: 503 });
  }
}
