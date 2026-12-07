import { maxPhotoBytes, photoTypes, pollInterval, pollTimeout, sampleModel, type TryOnRequest, type TryOnStatus } from "./try-on";

export async function validatePhoto(photo: Blob) {
  if (photo.size > maxPhotoBytes) return "fileSize" as const;
  if (!photoTypes.some((type) => type === photo.type)) return "fileType" as const;
  const bytes = new Uint8Array(await photo.slice(0, 12).arrayBuffer());
  const prefix = (...signature: number[]) => signature.every((value, index) => bytes[index] === value);
  const valid = photo.type === "image/jpeg" ? prefix(255, 216, 255)
    : photo.type === "image/png" ? prefix(137, 80, 78, 71, 13, 10, 26, 10)
      : prefix(82, 73, 70, 70) && bytes[8] === 87 && bytes[9] === 69 && bytes[10] === 66 && bytes[11] === 80;
  if (!valid) return "fileType" as const;
  try {
    const image = await createImageBitmap(photo);
    image.close();
  } catch {
    return "fileType" as const;
  }
  return null;
}

export async function hashPhoto(photo: Blob) {
  const hash = await crypto.subtle.digest("SHA-256", await photo.arrayBuffer());
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function waitForPoll(signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    const abort = () => { window.clearTimeout(timer); reject(signal.reason); };
    const timer = window.setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, pollInterval);
    signal.addEventListener("abort", abort, { once: true });
  });
}

export async function runTryOn(request: TryOnRequest, cancel: AbortSignal) {
  const deadline = AbortSignal.timeout(pollTimeout);
  const signal = AbortSignal.any([cancel, deadline]);
  try {
    const response = await fetch("/api/try-on", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(request), signal,
    });
    if (response.status === 429) return { error: "rate" } as const;
    if (!response.ok) return { error: "failed" } as const;
    const { jobId } = await response.json();
    for (;;) {
      await waitForPoll(signal);
      const poll = await fetch(`/api/try-on/${encodeURIComponent(jobId)}`, { cache: "no-store", signal });
      if (!poll.ok) return { error: "failed" } as const;
      const result: TryOnStatus = await poll.json();
      if (result.status === "pending") continue;
      if (result.status === "complete" && result.imageUrl === sampleModel.after) return { imageUrl: result.imageUrl } as const;
      return { error: "failed" } as const;
    }
  } catch (error) {
    if (cancel.aborted) throw error;
    return { error: deadline.aborted ? "timeout" : "failed" } as const;
  }
}
