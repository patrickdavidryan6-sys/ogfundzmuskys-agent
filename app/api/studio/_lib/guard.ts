const buckets = new Map<string, { count: number; resetAt: number }>();
const MAX_BUCKETS = 10_000;

export function guardStudioRequest(
  request: Request,
  route: "image" | "chat",
  maxBytes: number,
  limit: number,
  windowMs: number,
): Response | null {
  const origin = request.headers.get("origin");
  const requestOrigin = new URL(request.url).origin;
  const allowedOrigins = (process.env.STUDIO_ALLOWED_ORIGINS || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  if (origin && origin !== requestOrigin && !allowedOrigins.includes(origin)) {
    return Response.json({ error: "Request origin is not allowed." }, { status: 403 });
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > maxBytes) {
    return Response.json({ error: "Request body is too large." }, { status: 413 });
  }

  // Vercel's forwarded client IP is preferred; the fallback is best-effort for local development.
  const ip = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim()
    || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || "unknown";
  const now = Date.now();
  const key = `${route}:${ip}`;
  const current = buckets.get(key);

  if (!current || current.resetAt <= now) {
    if (buckets.size >= MAX_BUCKETS) {
      for (const [bucketKey, bucket] of buckets) {
        if (bucket.resetAt <= now) buckets.delete(bucketKey);
      }
      if (buckets.size >= MAX_BUCKETS) buckets.clear();
    }
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }

  if (current.count >= limit) {
    return Response.json(
      { error: "Too many requests. Please wait before trying again." },
      {
        status: 429,
        headers: { "Retry-After": String(Math.max(1, Math.ceil((current.resetAt - now) / 1000))) },
      },
    );
  }

  current.count += 1;
  return null;
}

export async function readJsonBody<T extends { payload?: unknown }>(
  request: Request,
  maxBytes: number,
): Promise<T | Response> {
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > maxBytes) {
    return Response.json({ error: "Request body is too large." }, { status: 413 });
  }

  try {
    return JSON.parse(raw) as T;
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
}
