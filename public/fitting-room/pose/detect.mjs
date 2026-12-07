import { FilesetResolver, PoseLandmarker } from "./runtime/vision_bundle.mjs";

const origin = location.origin;
window.addEventListener("message", async (event) => {
  if (event.origin !== origin || event.source !== parent || event.data?.type !== "fitting-pose-image") return;
  const image = event.data.image;
  if (!(image instanceof ImageBitmap)) return;
  let landmarker;
  try {
    const files = await FilesetResolver.forVisionTasks(new URL("./runtime", location.href).href);
    landmarker = await PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: new URL("./pose_landmarker_lite.task", location.href).href, delegate: "CPU" },
      runningMode: "IMAGE",
      numPoses: 1,
    });
    const start = performance.now();
    const points = landmarker.detect(image).landmarks[0] ?? null;
    parent.postMessage({ type: "fitting-pose-result", points, duration: performance.now() - start }, origin);
  } catch {
    parent.postMessage({ type: "fitting-pose-result", points: null }, origin);
  } finally {
    image.close();
    landmarker?.close();
  }
});
parent.postMessage({ type: "fitting-pose-ready" }, origin);
