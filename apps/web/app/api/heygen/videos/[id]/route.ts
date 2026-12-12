import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const apiKey = process.env.HEYGEN_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "HeyGen is not configured." }, { status: 503 });
  const { id } = await context.params;
  if (!/^[a-zA-Z0-9_-]{4,160}$/.test(id)) return NextResponse.json({ error: "Invalid video ID." }, { status: 400 });
  try {
    const response = await fetch(`https://api.heygen.com/v3/models/videos/${encodeURIComponent(id)}`, {
      headers: { "x-api-key": apiKey },
      cache: "no-store"
    });
    const result = await response.json();
    if (!response.ok) return NextResponse.json({ error: result?.message || "Could not retrieve HeyGen video status." }, { status: response.status });
    const data = result?.data ?? result;
    return NextResponse.json({
      video_id: data?.video_id ?? data?.id ?? id,
      status: data?.status ?? "processing",
      video_url: data?.video_url ?? null,
      failure_message: data?.failure_message ?? data?.error?.message ?? null
    });
  } catch {
    return NextResponse.json({ error: "Could not reach HeyGen." }, { status: 502 });
  }
}
