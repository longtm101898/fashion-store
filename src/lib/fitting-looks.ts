import type { TryOnCategory } from "./catalog";
import { selectPiece, type GarmentChoice, type Outfit } from "./fitting-overlay";

export const lookSlots = ["A", "B"] as const;
export type LookSlot = (typeof lookSlots)[number];
export type Look = { id: LookSlot; outfit: Outfit; category: TryOnCategory };
export type Looks = Record<LookSlot, Look>;

export function initialLooks(category: TryOnCategory = "tops", piece?: GarmentChoice): Looks {
  return { A: { id: "A", outfit: piece ? { [category]: piece } : {}, category }, B: { id: "B", outfit: {}, category: "tops" } };
}

export function selectLookPiece(looks: Looks, slot: LookSlot, category: TryOnCategory, piece?: GarmentChoice): Looks {
  const look = looks[slot];
  return { ...looks, [slot]: { ...look, outfit: selectPiece(look.outfit, category, piece) } };
}

export function swapLooks(looks: Looks): Looks {
  return { A: looks.B, B: looks.A };
}

export function comparisonSides<T>(looks: Partial<Record<LookSlot, T>>) {
  return { left: looks.B ? looks.A : undefined, right: looks.B ?? looks.A };
}
