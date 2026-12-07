export const locales = ["vi", "en"] as const;
export type Locale = (typeof locales)[number];
export type Currency = "VND" | "USD";
export const defaultLocale: Locale = "vi";
export const currencyDefaults: Record<Locale, Currency> = { vi: "VND", en: "USD" };
const formattingLocales: Record<Locale, string> = { vi: "vi-VN", en: "en-US" };

export function isLocale(value: string): value is Locale {
  return locales.some((locale) => locale === value);
}

export function isCurrency(value: string | null): value is Currency {
  return value === "VND" || value === "USD";
}

export function otherLocale(locale: Locale): Locale {
  return locale === "vi" ? "en" : "vi";
}

export function formatPrice(amount: number, currency: Currency, locale: Locale) {
  return new Intl.NumberFormat(formattingLocales[locale], { style: "currency", currency }).format(amount);
}
