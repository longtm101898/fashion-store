import { describe, expect, it } from "vitest";
import { catalog } from "./catalog";
import { aiSampleFor } from "./fitting-ai";
const tops = { id: "brick-blazer", alternate: false };
const bottoms = { id: "graphite-trouser", alternate: false };

describe("AI sample selection", () => {
  it.each(catalog)("uses the prepared image only for the default color of $id", (product) => {
    const outfit = { [product.tryOnCategory]: { id: product.id, alternate: false } };
    expect(aiSampleFor(outfit)).toBe(`/fitting-room/ai/${product.id}.webp`);
    expect(aiSampleFor({ [product.tryOnCategory]: { id: product.id, alternate: true } })).toBeUndefined();
  });

  it("keeps no garment, multiple garments and unavailable images on the local path", () => {
    expect(aiSampleFor({})).toBeUndefined();
    expect(aiSampleFor({ tops, bottoms })).toBeUndefined();
    expect(aiSampleFor({ tops: { ...tops, id: "unknown" } })).toBeUndefined();
  });
});
