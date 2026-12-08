import seed from "../data/catalog.json";
import alternateColors from "../data/colors.json";
import type { Currency, Locale } from "./store";

export const tryOnCategories = ["tops", "bottoms", "one-pieces"] as const;
export type TryOnCategory = (typeof tryOnCategories)[number];
export const sizes = ["XS", "S", "M", "L", "XL"] as const;
export type Size = (typeof sizes)[number];
export type GarmentShape = "blazer" | "shirt" | "tee" | "trousers" | "skirt" | "dress" | "wrap";

export type Product = {
  id: string;
  name: Record<Locale, string>;
  color: Record<Locale, string>;
  price: Record<Currency, number>;
  tryOnCategory: TryOnCategory;
  shape: GarmentShape;
  sizes: readonly Size[];
  tone: string;
  altColor: keyof typeof alternateColors;
};

export const catalog = seed as readonly Product[];

export function getProduct(id: string) {
  return catalog.find((product) => product.id === id);
}

export function productImage(id: string, alternate = false) {
  return `/garments/${id}${alternate ? "-alt" : ""}.svg`;
}

export function productAlt(product: Product, locale: Locale, alternate = false) {
  const color = alternate ? alternateColors[product.altColor].name : product.color;
  return `${product.name[locale]} — ${color[locale]}`;
}

export function productColors(product: Product) {
  return [
    { id: product.color.en.toLowerCase().replaceAll(" ", "-"), name: product.color, tone: product.tone },
    { id: product.altColor, ...alternateColors[product.altColor] },
  ];
}

export function productPath(locale: Locale, product: Product, colorIndex: number) {
  const path = `/${locale}/shop/${product.id}`;
  return colorIndex > 0 ? `${path}?${new URLSearchParams({ color: productColors(product)[colorIndex].id })}` : path;
}

export function relatedProducts(product: Product) {
  return catalog.filter((item) => item.id !== product.id && item.tryOnCategory === product.tryOnCategory).slice(0, 4);
}

const normalize = (value: string, locale: Locale) =>
  value.toLocaleLowerCase(locale).normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");

export function matchesQuery(product: Product, query: string, locale: Locale) {
  const input = normalize(query.trim(), locale);
  return normalize(`${product.name[locale]} ${productColors(product).map(({ name }) => name[locale]).join(" ")}`, locale).includes(input);
}

export function searchCatalog(query: string, locale: Locale) {
  return query.trim() ? catalog.filter((product) => matchesQuery(product, query, locale)) : [];
}
