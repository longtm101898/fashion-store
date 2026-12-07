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
const dayLength = 86_400_000;
const jobLifetime = 10 * 60_000;
type Job = { session: string; task: string; expires: number };
type Usage = { day: number; count: number };

export function createTryOnJobs(provider: TryOnProvider, now: () => number = Date.now, nextId: () => string = () => crypto.randomUUID()) {
  const jobs = new Map<string, Job>();
  const usage = new Map<string, Usage>();

  return {
    async start(session: string, request: TryOnRequest) {
      const time = now();
      const day = Math.floor(time / dayLength);
      for (const [id, job] of jobs) if (job.expires <= time) jobs.delete(id);
      for (const [id, record] of usage) if (record.day !== day) usage.delete(id);
      const count = usage.get(session)?.count ?? 0;
      if (count >= dailyLimit) return { error: "rate-limit" } as const;
      usage.set(session, { day, count: count + 1 });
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
      const job = jobs.get(jobId);
      if (!job || job.session !== session || job.expires <= now()) return null;
      try {
        return await provider.status(job.task);
      } catch {
        return { status: "failed" };
      }
    },
  };
}
