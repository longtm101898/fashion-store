import type { TryOnCategory } from "./catalog";

export type GarmentChoice = { id: string; alternate: boolean };
export type Outfit = Partial<Record<TryOnCategory, GarmentChoice>>;
export type Placement = { x: number; y: number; scale: number };

export const frame = { width: 720, height: 900 };
export const scaleRange = { min: 50, max: 180 };

export function photoFrame(photo: { width: number; height: number }) {
  const scale = Math.max(frame.width / photo.width, frame.height / photo.height);
  const width = photo.width * scale;
  const height = photo.height * scale;
  return { x: (frame.width - width) / 2, y: (frame.height - height) * .38, width, height };
}

const anchors = {
  tops: { x: 52, y: 56, width: .71, height: .43 },
  bottoms: { x: 52, y: 85, width: .47, height: .37 },
  "one-pieces": { x: 52, y: 66, width: .68, height: .63 },
} satisfies Record<TryOnCategory, { x: number; y: number; width: number; height: number }>;

export function selectPiece(outfit: Outfit, category: TryOnCategory, piece?: GarmentChoice): Outfit {
  const next = piece && category === "one-pieces" ? {} : { ...outfit };
  if (piece) {
    if (category !== "one-pieces") delete next["one-pieces"];
    next[category] = piece;
  } else {
    delete next[category];
  }
  return next;
}

export function layerOrder(outfit: Outfit): TryOnCategory[] {
  return outfit["one-pieces"] ? ["one-pieces"] : (["bottoms", "tops"] as const).filter((category) => outfit[category]);
}

export function defaultPlacement(category: TryOnCategory): Placement {
  const { x, y } = anchors[category];
  return { x, y, scale: 100 };
}

export function constrainPlacement({ x, y, scale }: Placement): Placement {
  return {
    x: Math.min(100, Math.max(0, Math.round(x))),
    y: Math.min(100, Math.max(0, Math.round(y))),
    scale: Math.min(scaleRange.max, Math.max(scaleRange.min, scale)),
  };
}

export function layerRect(category: TryOnCategory, art: { width: number; height: number }, placement: Placement) {
  const anchor = anchors[category];
  const factor = Math.min(frame.width * anchor.width / art.width, frame.height * anchor.height / art.height) * placement.scale / 100;
  const width = art.width * factor;
  const height = art.height * factor;
  return { x: frame.width * placement.x / 100 - width / 2, y: frame.height * placement.y / 100 - height / 2, width, height };
}
