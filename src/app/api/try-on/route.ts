import type { NextRequest } from "next/server";
import { readTryOnRequest } from "@/lib/try-on";
import { mockEnabled, readTryOnSession, sessionCookie, tryOnJobs, tryOnResponse } from "@/lib/try-on-server";

export async function POST(request: NextRequest) {
  if (!mockEnabled()) return tryOnResponse({ error: "provider" }, 503);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return tryOnResponse({ error: "invalid" }, 415);
  if (request.headers.get("sec-fetch-site") === "cross-site") return tryOnResponse({ error: "invalid" }, 403);

  let payload;
  try {
    const body = await request.text();
    if (body.length > 512) return tryOnResponse({ error: "invalid" }, 413);
    payload = readTryOnRequest(JSON.parse(body));
  } catch {
    return tryOnResponse({ error: "invalid" }, 400);
  }
  if (!payload) return tryOnResponse({ error: "invalid" }, 400);

  const saved = readTryOnSession(request);
  const session = saved ?? crypto.randomUUID();
  const result = await tryOnJobs.start(session, payload);
  const response = tryOnResponse(result, result.error === "rate-limit" ? 429 : result.error ? 503 : 202);
  if (!saved) response.cookies.set(sessionCookie, session, { httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", path: "/api/try-on" });
  return response;
}
