import { describe, expect, it } from "vitest";
import { catalog } from "./catalog";
import { aiSampleFor } from "./fitting-ai";
import { sampleModel } from "./try-on";

const sample = { personal: false, src: sampleModel.before };
const tops = { id: "brick-blazer", alternate: false };
const bottoms = { id: "graphite-trouser", alternate: false };

describe("AI sample selection", () => {
  it.each(catalog)("uses the prepared image only for the default color of $id", (product) => {
    const outfit = { [product.tryOnCategory]: { id: product.id, alternate: false } };
    expect(aiSampleFor(sample, outfit)).toBe(`/fitting-room/ai/${product.id}.webp`);
    expect(aiSampleFor(sample, { [product.tryOnCategory]: { id: product.id, alternate: true } })).toBeUndefined();
  });

  it("keeps personal photos, no garment, multiple garments and unavailable images on the local path", () => {
    expect(aiSampleFor({ ...sample, personal: true }, { tops })).toBeUndefined();
    expect(aiSampleFor({ ...sample, src: "blob:personal" }, { tops })).toBeUndefined();
    expect(aiSampleFor(sample, {})).toBeUndefined();
    expect(aiSampleFor(sample, { tops, bottoms })).toBeUndefined();
    expect(aiSampleFor(sample, { tops: { ...tops, id: "unknown" } })).toBeUndefined();
  });
});
