import seed from "../data/catalog.json";
import type { Currency, Locale } from "./store";

export const tryOnCategories = ["tops", "bottoms", "one-pieces"] as const;
export type TryOnCategory = (typeof tryOnCategories)[number];

export type Product = {
  id: string;
  name: Record<Locale, string>;
  color: Record<Locale, string>;
  price: Record<Currency, number>;
  tryOnCategory: TryOnCategory;
};

export const catalog = seed as readonly Product[];

export function productImage(id: string) {
  return `/garments/${id}.svg`;
}

export function searchCatalog(query: string, locale: Locale) {
  const normalize = (value: string) =>
    value.toLocaleLowerCase(locale).normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
  const input = normalize(query.trim());
  if (!input) return [];
  return catalog.filter((product) => normalize(`${product.name[locale]} ${product.color[locale]}`).includes(input));
}
