"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { currencyDefaults, formatPrice, isCurrency, type Currency, type Locale } from "@/lib/store";

const storageKey = "ltm.currency";
const currencyEvent = "ltm:currency";
let fallback: Currency | null = null;

function subscribe(notify: () => void) {
  window.addEventListener(currencyEvent, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(currencyEvent, notify);
    window.removeEventListener("storage", notify);
  };
}

function savedCurrency() {
  try {
    const stored = window.localStorage.getItem(storageKey);
    return isCurrency(stored) ? stored : null;
  } catch {
    return fallback;
  }
}

function saveCurrency(currency: Currency) {
  try {
    window.localStorage.setItem(storageKey, currency);
  } catch {
    fallback = currency;
  }
  window.dispatchEvent(new Event(currencyEvent));
}

const CurrencyContext = createContext<{ currency: Currency; locale: Locale; ready: boolean } | null>(null);
const serverCurrency = () => null;

export function CurrencyProvider({ children, locale }: { children: ReactNode; locale: Locale }) {
  const initial = currencyDefaults[locale];
  const current = useCallback(() => savedCurrency() ?? initial, [initial]);
  const selection = useSyncExternalStore<Currency | null>(subscribe, current, serverCurrency);
  const currency = selection ?? initial;
  const ready = selection !== null;
  const value = useMemo(() => ({ currency, locale, ready }), [currency, locale, ready]);
  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  const value = useContext(CurrencyContext);
  if (!value) throw new Error("CurrencyProvider is missing");
  return { ...value, setCurrency: saveCurrency };
}

export function Price({ amounts }: { amounts: Record<Currency, number> }) {
  const { currency, locale } = useCurrency();
  return <span className="price">{formatPrice(amounts[currency], currency, locale)}</span>;
}
