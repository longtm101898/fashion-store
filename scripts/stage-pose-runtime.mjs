import { copyFile, mkdir } from "node:fs/promises";

const source = new URL("../node_modules/@mediapipe/tasks-vision/", import.meta.url);
const target = new URL("../public/fitting-room/pose/runtime/", import.meta.url);
await mkdir(target, { recursive: true });
await Promise.all([
  "LICENSE", "NOTICE", "vision_bundle.mjs", "wasm/vision_wasm_internal.js", "wasm/vision_wasm_internal.wasm",
].map((file) => copyFile(new URL(file, source), new URL(file.split("/").at(-1), target))));
