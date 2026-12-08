import type { Size, TryOnCategory } from "./catalog";
import { defaultPlacement, selectPiece, type GarmentChoice, type Outfit, type Placement } from "./fitting-overlay";

export const lookSlots = ["A", "B"] as const;
export type LookSlot = (typeof lookSlots)[number];
export type LookPlacements = Record<TryOnCategory, Placement>;
export type Look = {
  id: LookSlot;
  outfit: Outfit;
  category: TryOnCategory;
  placements: LookPlacements;
  sizes: Partial<Record<TryOnCategory, Size | "">>;
};
export type Looks = Record<LookSlot, Look>;

export function defaultLookPlacements(): LookPlacements {
  return { tops: defaultPlacement("tops"), bottoms: defaultPlacement("bottoms"), "one-pieces": defaultPlacement("one-pieces") };
}

export function initialLooks(category: TryOnCategory = "tops", piece?: GarmentChoice): Looks {
  return {
    A: { id: "A", outfit: piece ? { [category]: piece } : {}, category, sizes: {}, placements: defaultLookPlacements() },
    B: { id: "B", outfit: {}, category: "tops", sizes: {}, placements: defaultLookPlacements() },
  };
}

export function selectLookPiece(looks: Looks, slot: LookSlot, category: TryOnCategory, piece?: GarmentChoice): Looks {
  const look = looks[slot];
  return { ...looks, [slot]: { ...look, outfit: selectPiece(look.outfit, category, piece), sizes: {}, placements: defaultLookPlacements() } };
}

export function swapLooks(looks: Looks): Looks {
  return { A: looks.B, B: looks.A };
}

export function comparisonSides<T>(looks: Partial<Record<LookSlot, T>>) {
  return { left: looks.B ? looks.A : undefined, right: looks.B ?? looks.A };
}
