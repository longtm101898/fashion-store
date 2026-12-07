import { describe, expect, it } from "vitest";
import { createTryOnJobs, mockTryOnProvider } from "./try-on-jobs";
import { readTryOnRequest, sampleModel, type TryOnRequest } from "./try-on";

const request: TryOnRequest = { photo: { sampleId: sampleModel.id }, garmentIds: ["brick-blazer"] };

describe("mock fitting jobs", () => {
  it("starts pending, completes for its own session, and expires", async () => {
    let time = 0;
    const now = () => time;
    let id = 0;
    const jobs = createTryOnJobs(mockTryOnProvider(now), now, () => `job-${++id}`);
    expect(await jobs.start("session-1", request)).toEqual({ jobId: "job-1" });
    expect(await jobs.status("session-1", "job-1")).toEqual({ status: "pending" });
    expect(await jobs.status("session-2", "job-1")).toBeNull();
    time = 2500;
    expect(await jobs.status("session-1", "job-1")).toEqual({ status: "complete", imageUrl: sampleModel.after });
    expect(await jobs.status("session-1", "job-1")).toBeNull();
    expect(await jobs.start("session-1", request)).toEqual({ jobId: "job-2" });
    time = 600000;
    expect(await jobs.status("session-1", "job-1")).toBeNull();
    time += 2500;
    expect(await jobs.status("session-1", "job-2")).toBeNull();
  });

  it("reports a provider status failure without exposing provider details", async () => {
    const jobs = createTryOnJobs({ submit: async () => "task", status: async () => { throw new Error("provider failure"); } }, () => 0, () => "job");
    expect(await jobs.start("session", request)).toEqual({ jobId: "job" });
    expect(await jobs.status("session", "job")).toEqual({ status: "failed" });
    expect(await jobs.status("session", "job")).toBeNull();
  });

  it("allows five jobs per session and UTC day, even for concurrent starts", async () => {
    let time = 86399999;
    let id = 0;
    const jobs = createTryOnJobs(mockTryOnProvider(() => time), () => time, () => String(++id));
    const results = await Promise.all(Array.from({ length: 6 }, () => jobs.start("first", request)));
    expect(results.filter((job) => job.jobId)).toHaveLength(5);
    expect(results[5]).toEqual({ error: "rate-limit" });
    expect(await jobs.start("second", request)).toHaveProperty("jobId");
    time++;
    expect(await jobs.start("first", request)).toHaveProperty("jobId");
  });

  it("allows at most 200 starts across sessions per UTC day", async () => {
    let time = 86399999;
    let id = 0;
    const jobs = createTryOnJobs(mockTryOnProvider(() => time), () => time, () => String(++id));
    const results = await Promise.all(Array.from({ length: 205 }, (_, index) => jobs.start(`session-${index}`, request)));
    expect(results.filter((job) => job.jobId)).toHaveLength(200);
    expect(results.slice(200)).toEqual(Array(5).fill({ error: "rate-limit" }));
    expect(await jobs.start("session-0", request)).toEqual({ error: "rate-limit" });
    time++;
    expect(await jobs.start("session-205", request)).toHaveProperty("jobId");
  });
});

describe("mock fitting payload", () => {
  it("accepts only a registered sample or SHA-256 digest and a supported outfit", () => {
    expect(readTryOnRequest(request)).toEqual(request);
    const outfit = { photo: { hash: "a".repeat(64) }, garmentIds: ["brick-blazer", "graphite-trouser"] };
    expect(readTryOnRequest(outfit)).toEqual(outfit);
    expect(readTryOnRequest({ ...request, photo: { sampleId: "unknown" } })).toBeNull();
    expect(readTryOnRequest({ ...request, photo: { hash: "data:image/jpeg;base64,abc" } })).toBeNull();
    expect(readTryOnRequest({ ...request, photo: { ...request.photo, data: "bytes" } })).toBeNull();
    expect(readTryOnRequest({ ...request, garmentIds: ["brick-blazer", "oat-shirt"] })).toBeNull();
    expect(readTryOnRequest({ ...request, garmentIds: ["brick-blazer", "brick-dress"] })).toBeNull();
    expect(readTryOnRequest({ ...request, garmentIds: ["not-in-catalog"] })).toBeNull();
  });
});
