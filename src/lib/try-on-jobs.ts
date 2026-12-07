import { sampleModel, type TryOnRequest, type TryOnStatus } from "./try-on";

export interface TryOnProvider {
  submit(request: TryOnRequest): Promise<string>;
  status(task: string): Promise<TryOnStatus>;
}

export function mockTryOnProvider(now: () => number = Date.now): TryOnProvider {
  return {
    async submit() {
      return String(now() + 2_500);
    },
    async status(task) {
      return now() < Number(task) ? { status: "pending" } : { status: "complete", imageUrl: sampleModel.after };
    },
  };
}

const dailyLimit = 5;
const dailySiteLimit = 200;
const maxTrackedSessions = dailySiteLimit;
const dayLength = 86_400_000;
const jobLifetime = 10 * 60_000;
type Job = { session: string; task: string; expires: number };

export function createTryOnJobs(provider: TryOnProvider, now: () => number = Date.now, nextId: () => string = () => crypto.randomUUID()) {
  const jobs = new Map<string, Job>();
  const usage = new Map<string, number>();
  let usageDay: number | undefined;
  let siteUsage = 0;

  function prune(time: number) {
    const day = Math.floor(time / dayLength);
    if (usageDay !== day) {
      usage.clear();
      usageDay = day;
      siteUsage = 0;
    }
    for (const [id, job] of jobs) if (job.expires <= time) jobs.delete(id);
  }

  return {
    async start(session: string, request: TryOnRequest) {
      prune(now());
      const count = usage.get(session) ?? 0;
      if (count >= dailyLimit || siteUsage >= dailySiteLimit || (count === 0 && usage.size >= maxTrackedSessions)) {
        return { error: "rate-limit" } as const;
      }
      usage.set(session, count + 1);
      siteUsage++;
      try {
        const task = await provider.submit(request);
        const jobId = nextId();
        jobs.set(jobId, { session, task, expires: now() + jobLifetime });
        return { jobId } as const;
      } catch {
        return { error: "provider" } as const;
      }
    },
    async status(session: string, jobId: string): Promise<TryOnStatus | null> {
      prune(now());
      const job = jobs.get(jobId);
      if (!job || job.session !== session) return null;
      try {
        const result = await provider.status(job.task);
        if (result.status !== "pending") jobs.delete(jobId);
        return result;
      } catch {
        jobs.delete(jobId);
        return { status: "failed" };
      }
    },
  };
}
