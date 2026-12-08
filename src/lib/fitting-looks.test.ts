import { describe, expect, it } from "vitest";
import { comparisonSides, initialLooks, selectLookPiece, swapLooks } from "./fitting-looks";

const blazer = { id: "brick-blazer", alternate: false };
const trousers = { id: "graphite-trouser", alternate: false };
const dress = { id: "brown-midi", alternate: false };

describe("fitting looks", () => {
  it("opens a product deep link in A and lets B choose another color independently", () => {
    const initial = initialLooks("tops", blazer);
    expect(initial.B.outfit).toEqual({});
    const looks = selectLookPiece(initial, "B", "tops", { ...blazer, alternate: true });
    expect(looks.A.outfit.tops).toEqual(blazer);
    expect(looks.B.outfit.tops?.alternate).toBe(true);
  });

  it("applies combination and dress replacement rules only inside the edited look", () => {
    let looks = initialLooks("tops", blazer);
    looks = selectLookPiece(looks, "A", "bottoms", trousers);
    looks = selectLookPiece(looks, "B", "one-pieces", dress);
    expect(looks.A.outfit).toEqual({ tops: blazer, bottoms: trousers });
    looks = selectLookPiece(looks, "A", "one-pieces", { ...dress, alternate: true });
    expect(looks.A.outfit).toEqual({ "one-pieces": { ...dress, alternate: true } });
    expect(looks.B.outfit).toEqual({ "one-pieces": dress });
  });

  it("swaps the outfits and their identities", () => {
    const looks = selectLookPiece(initialLooks("tops", blazer), "B", "bottoms", trousers);
    const swapped = swapLooks(looks);
    expect(swapped.A).toBe(looks.B);
    expect(swapped.B).toBe(looks.A);
    expect(swapLooks(swapped)).toEqual(looks);
  });

  it("keeps the original on the left for either single look", () => {
    expect(comparisonSides({ A: "a" })).toEqual({ left: undefined, right: "a" });
    expect(comparisonSides({ B: "b" })).toEqual({ left: undefined, right: "b" });
    expect(comparisonSides({ A: "a", B: "b" })).toEqual({ left: "a", right: "b" });
  });
});
