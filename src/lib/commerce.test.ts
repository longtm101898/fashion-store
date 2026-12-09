import { describe, expect, it } from "vitest";
import { catalog, getProduct, productColors, relatedProducts, sizes } from "./catalog";
import { catalogColors, filterAndSort, readCategory, readShopQuery, type ShopFilters } from "./shop";
import { suggestSize } from "./sizing";

const defaults: ShopFilters = { query: "", category: "", size: "", color: "" };

describe("shop filters and sort", () => {
  it("parses all supported query keys and ignores invalid or repeated values", () => {
    expect(readShopQuery({ q: " blazer ", category: "tops", size: "M", color: "ink", min: "0", max: "60.5", sort: "price-desc" })).toEqual({
      query: "blazer", category: "tops", size: "M", color: "ink", range: { minimum: "0", maximum: "60.5" }, priceCurrency: null, sort: "price-desc",
    });
    expect(readShopQuery({ q: ["a", "b"], category: "unknown", size: "XXL", color: "unknown", min: "-1", max: "Infinity", sort: "unknown" })).toEqual({
      query: "", category: "", size: "", color: "", range: { minimum: "", maximum: "" }, priceCurrency: null, sort: "featured",
    });
  });

  it("recognizes only supported price currencies in shop links", () => {
    expect(readShopQuery({ max: "55", currency: "USD" }).priceCurrency).toBe("USD");
    expect(readShopQuery({ min: "100000", currency: "VND" }).priceCurrency).toBe("VND");
    expect(readShopQuery({ currency: "EUR" }).priceCurrency).toBeNull();
    expect(readShopQuery({ currency: ["USD", "VND"] }).priceCurrency).toBeNull();
  });

  it("combines category, size, variant color, price and accent-insensitive search", () => {
    const results = filterAndSort(catalog, {
      category: "tops", size: "XL", color: "ink", minimum: 1290000, maximum: 1290000, query: "dang suong",
    }, "featured", "VND", "vi");
    expect(results.map(({ id }) => id)).toEqual(["brick-blazer"]);
    expect(filterAndSort(catalog, { ...defaults, category: "bottoms", size: "XS" }, "featured", "VND", "vi"))
      .toEqual(expect.arrayContaining([getProduct("drift-skirt")]));
  });

  it("uses the selected currency for the range rather than converting or sorting by VND", () => {
    const products = [
      { ...catalog[0], price: { VND: 100, USD: 80 } },
      { ...catalog[1], price: { VND: 200, USD: 10 } },
      { ...catalog[2], price: { VND: 300, USD: 10 } },
    ];
    expect(filterAndSort(products, { ...defaults, maximum: 15 }, "price-asc", "USD", "en")).toEqual(products.slice(1));
    expect(filterAndSort(products, { ...defaults, maximum: 15 }, "price-asc", "VND", "en")).toEqual([]);
    expect(filterAndSort(products, defaults, "price-asc", "USD", "en")).toEqual([products[1], products[2], products[0]]);
    expect(filterAndSort(products, defaults, "price-desc", "VND", "en")).toEqual([...products].reverse());
    expect(filterAndSort(products, defaults, "featured", "USD", "en")).toEqual(products);
  });

  it("sorts by localized names and lists each filter color only once", () => {
    const products = catalog.slice(0, 4);
    expect(filterAndSort(products, defaults, "name", "USD", "en").map(({ id }) => id))
      .toEqual(["oat-shirt", "graphite-trouser", "brick-blazer", "brown-midi"]);
    const colors = catalogColors(catalog, "vi");
    expect(colors.filter(({ id }) => id === "oat")).toHaveLength(1);
    expect(readCategory("one-pieces")).toBe("one-pieces");
    expect(readCategory("accessories")).toBe("");
  });

  it("uses distinct variant colors and valid sizes for all products, and excludes the current product from related items", () => {
    for (const product of catalog) {
      const colors = productColors(product);
      expect(colors[0].id).not.toBe(colors[1].id);
      expect(colors.every(({ tone }) => /^#[\da-f]{6}$/i.test(tone))).toBe(true);
      expect(product.sizes.every((size) => sizes.includes(size))).toBe(true);
      expect(product.sizes.length).toBeGreaterThan(0);
      expect(relatedProducts(product)).toHaveLength(4);
      expect(relatedProducts(product).every((item) => item.id !== product.id && item.tryOnCategory === product.tryOnCategory)).toBe(true);
    }
  });
});

describe("size suggestion", () => {
  it("returns deterministic sizes using both height and weight", () => {
    expect(suggestSize(150, 35)).toBe("XS");
    expect(suggestSize(170, 58)).toBe("S");
    expect(suggestSize(170, 58.01)).toBe("M");
    expect(suggestSize(180, 85)).toBe("L");
    expect(suggestSize(210, 180)).toBe("XL");
    expect(suggestSize(160, 60)).not.toBe(suggestSize(190, 60));
  });

  it("rejects missing, non-finite or out-of-range measurements", () => {
    expect(suggestSize(Number.NaN, 55)).toBeNull();
    expect(suggestSize(170, Number.POSITIVE_INFINITY)).toBeNull();
    expect(suggestSize(0, 0)).toBeNull();
    expect(suggestSize(129, 55)).toBeNull();
    expect(suggestSize(211, 55)).toBeNull();
    expect(suggestSize(170, 34)).toBeNull();
    expect(suggestSize(170, 181)).toBeNull();
  });
});
