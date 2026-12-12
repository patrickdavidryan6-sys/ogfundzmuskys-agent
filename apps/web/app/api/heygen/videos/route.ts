import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const apiKey = process.env.HEYGEN_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "HeyGen is not configured. Set HEYGEN_API_KEY on the server." }, { status: 503 });
  }
  try {
    const body = await request.json();
    const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
    const duration = Number(body?.duration ?? 10);
    const resolution = body?.resolution === "480p" ? "480p" : "768p";
    const aspectRatio = ["16:9", "9:16", "1:1", "4:3", "3:4", "21:9"].includes(body?.aspect_ratio) ? body.aspect_ratio : "16:9";
    if (prompt.length < 10 || prompt.length > 8000) {
      return NextResponse.json({ error: "Video prompt must contain 10–8,000 characters." }, { status: 400 });
    }
    if (!Number.isInteger(duration) || duration < 5 || duration > 15) {
      return NextResponse.json({ error: "HeyGen Video duration must be between 5 and 15 seconds." }, { status: 400 });
    }

    const upstream = await fetch("https://api.heygen.com/v3/models/videos", {
      method: "POST",
      headers: { "x-api-key": apiKey, "content-type": "application/json" },
      body: JSON.stringify({
        model: "heygen-video-1",
        mode: "text_to_video",
        prompt,
        duration,
        resolution,
        aspect_ratio: aspectRatio
      }),
      cache: "no-store"
    });
    const result = await upstream.json();
    if (!upstream.ok) {
      return NextResponse.json({ error: result?.message || result?.error?.message || "HeyGen video request failed." }, { status: upstream.status });
    }
    const data = result?.data ?? result;
    const videoId = data?.video_id ?? data?.id;
    if (!videoId) {
      return NextResponse.json({ error: "HeyGen accepted no recognizable video ID.", details: result }, { status: 502 });
    }
    return NextResponse.json({ video_id: videoId, status: data?.status ?? "pending" }, { status: 202 });
  } catch {
    return NextResponse.json({ error: "Could not submit the HeyGen video request." }, { status: 502 });
  }
}
