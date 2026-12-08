"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { useSyncExternalStore } from "react";
import { cartLineKey, maxQuantity, normalizeCartLines, readPromo, resolveVariant, type CartLine, type CartVariant } from "./order";

type CartState = {
  lines: CartLine[];
  promo: ReturnType<typeof readPromo>;
  setPromo: (promo: ReturnType<typeof readPromo>) => void;
  add: (variant: CartVariant, quantity?: number) => boolean;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
};
const cartStorageKey = "ltm.cart";

export const useCartDrawer = create<{ open: boolean; added: boolean; setOpen: (open: boolean, added?: boolean) => void }>()((set) => ({
  open: false,
  added: false,
  setOpen: (open, added = false) => set({ open, added }),
}));

export const useCart = create<CartState>()(persist(
  (set) => ({
    lines: [],
    promo: null,
    setPromo: (promo) => set({ promo }),
    add: (variant, quantity = 1) => {
      if (!resolveVariant(variant) || !Number.isInteger(quantity) || quantity < 1 || quantity > maxQuantity) return false;
      void useCart.persist?.rehydrate();
      set(({ lines }) => {
        const key = cartLineKey(variant);
        return {
          lines: lines.some((line) => cartLineKey(line) === key)
            ? lines.map((line) => cartLineKey(line) === key ? { ...line, quantity: Math.min(maxQuantity, line.quantity + quantity) } : line)
            : [...lines, { ...variant, quantity }],
        };
      });
      useCartDrawer.getState().setOpen(true, true);
      return true;
    },
    setQuantity: (key, quantity) => {
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > maxQuantity) return;
      void useCart.persist?.rehydrate();
      set(({ lines }) => ({ lines: lines.map((line) => cartLineKey(line) === key ? { ...line, quantity } : line) }));
    },
    remove: (key) => {
      void useCart.persist?.rehydrate();
      set(({ lines }) => ({ lines: lines.filter((line) => cartLineKey(line) !== key) }));
    },
    clear: () => {
      set({ lines: [], promo: null });
      useCartDrawer.getState().setOpen(false);
    },
  }),
  {
    name: cartStorageKey,
    storage: createJSONStorage(() => localStorage),
    partialize: ({ lines, promo }) => ({ lines, promo }),
    merge: (persisted, current) => {
      const saved = persisted as Pick<CartState, "lines" | "promo"> | undefined;
      return { ...current, lines: Array.isArray(saved?.lines) ? normalizeCartLines(saved.lines) : [], promo: readPromo(saved?.promo) };
    },
    skipHydration: true,
  },
));
const subscribe = (notify: () => void) => useCart.persist?.onFinishHydration(notify) ?? (() => {});
const isReady = () => useCart.persist?.hasHydrated() ?? true;

export function useCartReady() {
  return useSyncExternalStore(subscribe, isReady, () => false);
}
export function syncCartAcrossTabs() {
  function onStorage(event: StorageEvent) {
    if (event.storageArea === window.localStorage && (event.key === cartStorageKey || event.key === null)) {
      void useCart.persist?.rehydrate();
    }
  }
  window.addEventListener("storage", onStorage);
  if (!useCart.persist?.hasHydrated()) void useCart.persist?.rehydrate();
  return () => window.removeEventListener("storage", onStorage);
}
