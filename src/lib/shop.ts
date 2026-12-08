import { catalog, matchesQuery, productColors, sizes, tryOnCategories, type Product, type Size, type TryOnCategory } from "./catalog";
import { isCurrency, type Currency, type Locale } from "./store";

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

export type ShopQuery = Omit<ShopFilters, "minimum" | "maximum"> & {
  range: { minimum: string; maximum: string };
  priceCurrency: Currency | null;
  sort: Sort;
};

export function readShopQuery(params: Record<string, string | string[] | undefined>): ShopQuery {
  function read(key: string) {
    const value = params[key];
    return typeof value === "string" ? value.trim() : "";
  }
  function price(key: string) {
    const value = read(key);
    return /^(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value) && Number.isFinite(Number(value)) ? value : "";
  }
  const size = read("size");
  const color = read("color");
  const sort = read("sort");
  const priceCurrency = read("currency");
  return {
    query: read("q").slice(0, 120),
    category: readCategory(read("category")),
    size: sizes.find((option) => option === size) ?? "",
    color: color && catalog.some((product) => productColors(product).some((option) => option.id === color)) ? color : "",
    range: { minimum: price("min"), maximum: price("max") },
    priceCurrency: isCurrency(priceCurrency) ? priceCurrency : null,
    sort: sortOptions.find((option) => option === sort) ?? "featured",
  };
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
