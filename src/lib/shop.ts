import { matchesQuery, productColors, tryOnCategories, type Product, type Size, type TryOnCategory } from "./catalog";
import type { Currency, Locale } from "./store";

export const sortOptions = ["featured", "price-asc", "price-desc", "name"] as const;
export type Sort = (typeof sortOptions)[number];

export type ShopFilters = {
  query: string;
  category: TryOnCategory | "";
  size: Size | "";
  color: string;
  minimum?: number;
  maximum?: number;
};

export function readCategory(value?: string): ShopFilters["category"] {
  return tryOnCategories.find((category) => category === value) ?? "";
}

export function catalogColors(products: readonly Product[], locale: Locale) {
  const colors = new Map(products.flatMap(productColors).map((color) => [color.id, color]));
  return [...colors.values()].sort((a, b) => a.name[locale].localeCompare(b.name[locale], locale));
}

export function filterAndSort(products: readonly Product[], filters: ShopFilters, sort: Sort, currency: Currency, locale: Locale) {
  const results = products.filter((product) => (
    (!filters.category || product.tryOnCategory === filters.category)
    && (!filters.size || product.sizes.includes(filters.size))
    && (!filters.color || productColors(product).some(({ id }) => id === filters.color))
    && (filters.minimum === undefined || product.price[currency] >= filters.minimum)
    && (filters.maximum === undefined || product.price[currency] <= filters.maximum)
    && (!filters.query || matchesQuery(product, filters.query, locale))
  ));
  if (sort === "price-asc") return results.sort((a, b) => a.price[currency] - b.price[currency]);
  if (sort === "price-desc") return results.sort((a, b) => b.price[currency] - a.price[currency]);
  if (sort === "name") return results.sort((a, b) => a.name[locale].localeCompare(b.name[locale], locale));
  return results;
}
