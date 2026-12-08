import { getProduct, productImage, type TryOnCategory } from "./catalog";
import { aiSampleFor } from "./fitting-ai";
import { frame, layerOrder, layerRect, photoFrame, type GarmentChoice, type Outfit, type Placement } from "./fitting-overlay";
import type { Pose } from "./fitting-pose";
import type { PoseLayer } from "./fitting-pose-painter";

export type Preview = {
  original: HTMLCanvasElement;
  layers: (PoseLayer & { choice: GarmentChoice })[];
  aiSample?: HTMLCanvasElement;
  fitted?: { poses: Partial<Record<TryOnCategory, Pose>>; light: Uint8Array; paint: typeof import("./fitting-pose-painter").paintFitted };
};

const posesByPhoto = new WeakMap<{ src: string }, Pose>();

function canvas(width: number, height: number) {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  return element;
}

async function loadImage(src: string, signal: AbortSignal) {
  const image = new Image();
  image.src = src;
  await image.decode();
  signal.throwIfAborted();
  return image;
}

async function loadArtwork(choice: GarmentChoice, signal: AbortSignal) {
  const response = await fetch(productImage(choice.id, choice.alternate), { signal });
  if (!response.ok) throw new Error("Garment artwork unavailable");
  const svg = new DOMParser().parseFromString(await response.text(), "image/svg+xml").documentElement;
  const garment = svg.querySelector(":scope > g");
  if (!garment || svg.localName !== "svg") throw new Error("Garment silhouette unavailable");
  svg.querySelectorAll(":scope > rect").forEach((rect) => rect.remove());
  garment.removeAttribute("filter");
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" }));
  try {
    const image = await loadImage(url, signal);
    const source = canvas(480, 640);
    const context = source.getContext("2d", { willReadFrequently: true })!;
    context.drawImage(image, 0, 0, source.width, source.height);
    const pixels = context.getImageData(0, 0, source.width, source.height).data;
    let left = source.width, right = -1, top = source.height, bottom = -1;
    for (let y = 0; y < source.height; y++) {
      for (let x = 0; x < source.width; x++) {
        if (!pixels[(y * source.width + x) * 4 + 3]) continue;
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
    if (right < left) throw new Error("Empty garment silhouette");
    const art = canvas(right - left + 1, bottom - top + 1);
    art.getContext("2d")!.drawImage(source, -left, -top);
    return art;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function preparePreview(selected: { personal: boolean; src: string }, outfit: Outfit, signal: AbortSignal): Promise<Preview> {
  const sampleSrc = aiSampleFor(selected, outfit);
  const [photo, result] = await Promise.all([
    loadImage(selected.src, signal),
    (async () => {
      if (sampleSrc) {
        const sample = await loadImage(sampleSrc, signal).catch(() => undefined);
        signal.throwIfAborted();
        if (sample) return { sample };
      }
      const layers = await Promise.all(layerOrder(outfit).map(async (category) => {
        const choice = outfit[category]!;
        return { category, choice, shape: getProduct(choice.id)!.shape, art: await loadArtwork(choice, signal) };
      }));
      return { layers };
    })(),
  ]);
  const original = canvas(frame.width, frame.height);
  const bounds = photoFrame({ width: photo.naturalWidth, height: photo.naturalHeight });
  original.getContext("2d")!.drawImage(photo, bounds.x, bounds.y, bounds.width, bounds.height);
  if (result.sample) {
    const aiSample = canvas(frame.width, frame.height);
    aiSample.getContext("2d")!.drawImage(result.sample, bounds.x, bounds.y, bounds.width, bounds.height);
    return { original, layers: [], aiSample };
  }
  const { layers } = result;
  const preview: Preview = { original, layers };
  try {
    const [{ detectLandmarks }, { poseForGarment, poseFromLandmarks }, { shadeMap, paintFitted }] = await Promise.all([
      import("./fitting-pose-detector"), import("./fitting-pose"), import("./fitting-pose-painter"),
    ]);
    signal.throwIfAborted();
    let pose = posesByPhoto.get(selected);
    if (!pose) {
      const points = await detectLandmarks(photo, signal);
      signal.throwIfAborted();
      pose = (points && poseFromLandmarks(points, bounds)) ?? undefined;
    }
    if (pose) {
      posesByPhoto.set(selected, pose);
      const poses: Partial<Record<TryOnCategory, Pose>> = {};
      for (const { category } of layers) {
        const fit = poseForGarment(pose, category);
        if (fit) poses[category] = fit;
      }
      if (Object.keys(poses).length) preview.fitted = { poses, light: shadeMap(original), paint: paintFitted };
    }
  } catch {
    signal.throwIfAborted();
  }
  signal.throwIfAborted();
  return preview;
}

export function paintPreview(target: HTMLCanvasElement, preview: Preview, placements: Record<TryOnCategory, Placement>) {
  const context = target.getContext("2d")!;
  context.clearRect(0, 0, frame.width, frame.height);
  if (preview.aiSample) {
    context.drawImage(preview.aiSample, 0, 0);
    return;
  }
  context.drawImage(preview.original, 0, 0);
  if (preview.fitted) {
    const { paint, poses, light } = preview.fitted;
    if (preview.layers.every(({ category }) => poses[category])) {
      paint(context, preview.layers, poses, light, placements);
    } else {
      for (const layer of preview.layers) {
        if (poses[layer.category]) paint(context, [layer], poses, light, placements);
        else paintAnchored(context, [layer], placements);
      }
    }
    return;
  }
  paintAnchored(context, preview.layers, placements);
}

function paintAnchored(context: CanvasRenderingContext2D, layers: PoseLayer[], placements: Record<TryOnCategory, Placement>) {
  context.save();
  context.shadowColor = "rgba(33, 29, 25, .27)";
  context.shadowBlur = 9;
  context.shadowOffsetY = 5;
  for (const { category, art } of layers) {
    const rect = layerRect(category, art, placements[category]);
    context.drawImage(art, rect.x, rect.y, rect.width, rect.height);
  }
  context.restore();
}
