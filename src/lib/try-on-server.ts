import { NextRequest, NextResponse } from "next/server";
import { createTryOnJobs, mockTryOnProvider } from "./try-on-jobs";

const state = globalThis as typeof globalThis & { ltmTryOnJobs?: ReturnType<typeof createTryOnJobs> };
export const tryOnJobs = state.ltmTryOnJobs ??= createTryOnJobs(mockTryOnProvider());
export const sessionCookie = "ltm-try-on";
export const mockEnabled = () => (process.env.TRYON_MODE ?? "mock") === "mock";

export function readTryOnSession(request: NextRequest) {
  const value = request.cookies.get(sessionCookie)?.value;
  return value && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(value) ? value : null;
}

export function tryOnResponse(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}
