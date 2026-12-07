import type { Landmark } from "./fitting-pose";

export async function detectLandmarks(photo: HTMLImageElement, signal: AbortSignal): Promise<Landmark[] | null> {
  const scale = Math.min(1, 640 / Math.max(photo.naturalWidth, photo.naturalHeight));
  const bitmap = await createImageBitmap(photo, { resizeWidth: Math.max(1, Math.round(photo.naturalWidth * scale)),
    resizeHeight: Math.max(1, Math.round(photo.naturalHeight * scale)) });
  if (signal.aborted) {
    bitmap.close();
    signal.throwIfAborted();
  }
  return new Promise((resolve) => {
    const frame = document.createElement("iframe");
    frame.src = "/fitting-room/pose/index.html";
    frame.title = "Local pose detection";
    frame.hidden = true;
    let transferred = false;
    const timeout = window.setTimeout(finish, 15_000);
    function finish(points: Landmark[] | null = null) {
      window.clearTimeout(timeout);
      signal.removeEventListener("abort", cancel);
      window.removeEventListener("message", message);
      if (!transferred) bitmap.close();
      frame.remove();
      resolve(points);
    }
    function cancel() { finish(); }
    function message(event: MessageEvent) {
      if (event.origin !== location.origin || event.source !== frame.contentWindow) return;
      if (event.data?.type === "fitting-pose-ready" && !transferred) {
        frame.contentWindow?.postMessage({ type: "fitting-pose-image", image: bitmap }, location.origin, [bitmap]);
        transferred = true;
      } else if (event.data?.type === "fitting-pose-result") {
        const { duration, points } = event.data;
        if (Number.isFinite(duration)) performance.measure("fitting-pose-inference", { start: performance.now() - duration, duration });
        finish(Array.isArray(points) ? points : null);
      }
    }
    signal.addEventListener("abort", cancel, { once: true });
    window.addEventListener("message", message);
    document.body.append(frame);
  });
}
