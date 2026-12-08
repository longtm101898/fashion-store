import type { Metadata } from "next";
import { catalog, productImage, type Product } from "./catalog";
import { getCommerceCopy } from "./commerce-copy";
import { getProductSpec } from "./product-specs";
import { defaultLocale, currencyDefaults, locales, otherLocale, type Locale } from "./store";
import { fittingPath } from "./try-on";

const socialLocales = { vi: "vi_VN", en: "en_US" } as const;
const socialAlt = {
  vi: "ltm · Minh hoạ blazer đỏ gạch trong bộ sưu tập Dáng thường ngày",
  en: "ltm · Brick-red blazer illustration from the Everyday Shapes collection",
} as const;

export const siteOrigin = process.env.SITE_URL ?? "http://127.0.0.1:3029";
export const localizedPath = (locale: Locale, path = "") => `/${locale}${path}`;
export const absoluteUrl = (path: string) => siteOrigin ? new URL(path, siteOrigin).href : undefined;

export function languageAlternates(path: string) {
  if (!siteOrigin) return undefined;
  const vi = new URL(localizedPath("vi", path), siteOrigin).href;
  const en = new URL(localizedPath("en", path), siteOrigin).href;
  return { vi, en, "x-default": defaultLocale === "vi" ? vi : en };
}

export function storefrontMetadata(locale: Locale, path: string, title: string, description: string): Metadata {
  const url = absoluteUrl(localizedPath(locale, path));
  const image = absoluteUrl("/social/ltm-collection.jpg");
  if (!url || !image) return { title, description };
  return {
    title, description,
    alternates: { canonical: url, languages: languageAlternates(path) },
    openGraph: {
      type: "website", siteName: "ltm", url, title, description, locale: socialLocales[locale],
      alternateLocale: [socialLocales[otherLocale(locale)]],
      images: [{ url: image, width: 1200, height: 630, alt: socialAlt[locale] }],
    },
    twitter: { card: "summary_large_image", title, description, images: [{ url: image, alt: socialAlt[locale] }] },
  };
}

export function productDescription(product: Product, locale: Locale) {
  return `${product.name[locale]} · ${product.color[locale]}. ${getCommerceCopy(locale).sampleProduct}`;
}

export function productStructuredData(product: Product, locale: Locale) {
  const url = absoluteUrl(localizedPath(locale, `/shop/${product.id}`));
  if (!url) return null;
  const currency = currencyDefaults[locale];
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name[locale],
    description: productDescription(product, locale),
    image: [absoluteUrl(productImage(product.id)), absoluteUrl(productImage(product.id, true))],
    sku: getProductSpec(product.id).sku,
    brand: { "@type": "Brand", name: "ltm" },
    offers: { "@type": "Offer", url, priceCurrency: currency, price: product.price[currency] },
  };
}

export function storefrontSitemap() {
  const paths = ["", "/shop", fittingPath, ...catalog.map(({ id }) => `/shop/${id}`)];
  return paths.flatMap((path) => {
    const languages = languageAlternates(path);
    if (!languages) return [];
    return locales.map((locale) => ({ url: languages[locale], alternates: { languages } }));
  });
}
