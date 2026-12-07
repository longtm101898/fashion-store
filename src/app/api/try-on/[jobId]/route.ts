import type { NextRequest } from "next/server";
import { mockEnabled, readTryOnSession, tryOnJobs, tryOnResponse } from "@/lib/try-on-server";

export async function GET(request: NextRequest, { params }: { params: Promise<{ jobId: string }> }) {
  if (!mockEnabled()) return tryOnResponse({ error: "provider" }, 503);
  const { jobId } = await params;
  const session = readTryOnSession(request);
  const result = session ? await tryOnJobs.status(session, jobId) : null;
  return result ? tryOnResponse(result) : tryOnResponse({ error: "missing" }, 404);
}
