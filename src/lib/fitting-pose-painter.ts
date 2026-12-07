import { defaultPlacement, frame, type Placement } from "./fitting-overlay";
import { garmentMesh, triangleTransform, type Point, type Pose } from "./fitting-pose";
import type { GarmentShape, TryOnCategory } from "./catalog";

export type PoseLayer = { category: TryOnCategory; shape: GarmentShape; art: HTMLCanvasElement };

export function shadeMap(photo: HTMLCanvasElement) {
  const context = photoContext();
  context.filter = "blur(4px)";
  context.drawImage(photo, 0, 0);
  const pixels = context.getImageData(0, 0, frame.width, frame.height).data;
  const light = new Uint8Array(frame.width * frame.height);
  for (let i = 0; i < light.length; i++) {
    const p = i * 4;
    light[i] = pixels[p + 3] < 100 ? 132 : .213 * pixels[p] + .715 * pixels[p + 1] + .072 * pixels[p + 2];
  }
  return light;
}

function photoContext() {
  const canvas = document.createElement("canvas");
  canvas.width = frame.width;
  canvas.height = frame.height;
  return canvas.getContext("2d", { willReadFrequently: true })!;
}

function warp(context: CanvasRenderingContext2D, layer: PoseLayer, pose: Pose, placement: Placement) {
  for (const { source, target } of garmentMesh(pose, layer.shape, layer.art, placement, defaultPlacement(layer.category))) {
    const transform = triangleTransform(source, target);
    if (!transform || transform[0] * transform[3] - transform[1] * transform[2] <= 0) continue;
    const center = target.reduce((sum, point) => ({ x: sum.x + point.x / 3, y: sum.y + point.y / 3 }), { x: 0, y: 0 });
    const bleed = (point: Point): [number, number] => {
      const dx = point.x - center.x, dy = point.y - center.y;
      const factor = .65 / (Math.hypot(dx, dy) || 1);
      return [point.x + dx * factor, point.y + dy * factor];
    };
    context.save();
    context.beginPath();
    context.moveTo(...bleed(target[0]));
    context.lineTo(...bleed(target[1]));
    context.lineTo(...bleed(target[2]));
    context.closePath();
    context.clip();
    context.transform(...transform);
    context.drawImage(layer.art, 0, 0);
    context.restore();
  }
}

export function paintFitted(context: CanvasRenderingContext2D, layers: PoseLayer[], poses: Partial<Record<TryOnCategory, Pose>>, light: Uint8Array, placements: Record<TryOnCategory, Placement>) {
  const overlay = photoContext();
  for (const layer of layers) {
    const pose = poses[layer.category];
    if (pose) warp(overlay, layer, pose, placements[layer.category]);
  }
  const shaded = overlay.getImageData(0, 0, frame.width, frame.height);
  for (let i = 0; i < light.length; i++) {
    const p = i * 4;
    if (!shaded.data[p + 3]) continue;
    const gain = 1 + Math.min(.22, Math.max(-.32, (light[i] - 132) / 330));
    shaded.data[p] *= gain;
    shaded.data[p + 1] *= gain;
    shaded.data[p + 2] *= gain;
  }
  overlay.putImageData(shaded, 0, 0);
  context.save();
  context.shadowColor = "rgba(33, 29, 25, .37)";
  context.shadowBlur = 8;
  context.shadowOffsetY = 3;
  context.filter = "blur(.85px)";
  context.drawImage(overlay.canvas, 0, 0);
  context.restore();
}
