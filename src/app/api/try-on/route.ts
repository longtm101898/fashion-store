import type { NextRequest } from "next/server";
import { readTryOnRequest } from "@/lib/try-on";
import { mockEnabled, readTryOnSession, sessionCookie, tryOnJobs, tryOnResponse } from "@/lib/try-on-server";

const maxBodyBytes = 512;

async function readBody(request: NextRequest) {
  if (Number(request.headers.get("content-length")) > maxBodyBytes) return null;
  const reader = request.body?.getReader();
  if (!reader) return "";
  const body = new Uint8Array(maxBodyBytes);
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return new TextDecoder().decode(body.subarray(0, length));
      if (length + value.byteLength > maxBodyBytes) {
        void reader.cancel().catch(() => {});
        return null;
      }
      body.set(value, length);
      length += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: NextRequest) {
  if (!mockEnabled()) return tryOnResponse({ error: "provider" }, 503);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return tryOnResponse({ error: "invalid" }, 415);
  if (request.headers.get("sec-fetch-site") === "cross-site") return tryOnResponse({ error: "invalid" }, 403);

  let payload;
  try {
    const body = await readBody(request);
    if (body === null) return tryOnResponse({ error: "invalid" }, 413);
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
