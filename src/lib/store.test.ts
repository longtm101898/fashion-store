import { describe, expect, it } from "vitest";
import { catalog, searchCatalog, tryOnCategories } from "./catalog";
import { getDictionary } from "./dictionary";
import { currencyDefaults, defaultLocale, formatPrice, isCurrency, isLocale, otherLocale } from "./store";

describe("storefront locale and prices", () => {
  it("defaults to Vietnamese and only recognizes the two storefront locales", () => {
    expect(defaultLocale).toBe("vi");
    expect(isLocale("vi")).toBe(true);
    expect(isLocale("en")).toBe(true);
    expect(isLocale("fr")).toBe(false);
    expect(otherLocale("vi")).toBe("en");
    expect(otherLocale("en")).toBe("vi");
  });

  it("provides complete, localized dictionaries", () => {
    const vi = getDictionary("vi");
    const en = getDictionary("en");
    expect(Object.keys(en).sort()).toEqual(Object.keys(vi).sort());
    expect(vi.heroSecond).toBe("cách mình.");
    expect(en.heroSecond).toBe("your way.");
    expect(vi.fittingText).toContain("giả lập");
  });

  it("formats currency independently of the interface language", () => {
    expect(currencyDefaults).toEqual({ vi: "VND", en: "USD" });
    expect(formatPrice(1290000, "VND", "vi")).toBe("1.290.000\u00a0₫");
    expect(formatPrice(52, "USD", "en")).toBe("$52.00");
    expect(formatPrice(52, "USD", "vi")).toBe("52,00\u00a0US$");
    expect(formatPrice(1290000, "VND", "en")).toBe("₫1,290,000");
    expect(isCurrency("EUR")).toBe(false);
    expect(isCurrency(null)).toBe(false);
  });
});

describe("sample catalog", () => {
  it("has 24 unique records, each with both languages and both prices", () => {
    expect(catalog).toHaveLength(24);
    expect(new Set(catalog.map((item) => item.id)).size).toBe(24);
    for (const group of tryOnCategories) {
      expect(catalog.filter((item) => item.tryOnCategory === group)).toHaveLength(8);
    }
    for (const item of catalog) {
      expect(item.name.en && item.name.vi && item.color.en && item.color.vi).toBeTruthy();
      expect(item.price.VND).toBeGreaterThan(0);
      expect(item.price.USD).toBeGreaterThan(0);
    }
  });

  it("searches the localized names and colors without requiring Vietnamese accents", () => {
    expect(searchCatalog("  ĐỎ GẠCH ", "vi").map((product) => product.id)).toEqual(["brick-blazer", "brick-dress"]);
    expect(searchCatalog("do gach", "vi")).toEqual(searchCatalog("đỏ gạch", "vi"));
    expect(searchCatalog("Relaxed blazer", "en").map((product) => product.id)).toEqual(["brick-blazer"]);
    expect(searchCatalog("  ", "en")).toEqual([]);
  });
});
