"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { useSyncExternalStore } from "react";
import { cartLineKey, maxQuantity, normalizeCartLines, resolveVariant, type CartLine, type CartVariant } from "./order";

type CartState = {
  lines: CartLine[];
  add: (variant: CartVariant) => boolean;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
};
const cartStorageKey = "ltm.cart";

export const useCartDrawer = create<{ open: boolean; setOpen: (open: boolean) => void }>()((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}));

export const useCart = create<CartState>()(persist(
  (set) => ({
    lines: [],
    add: (variant) => {
      if (!resolveVariant(variant)) return false;
      void useCart.persist?.rehydrate();
      set(({ lines }) => {
        const key = cartLineKey(variant);
        return {
          lines: lines.some((line) => cartLineKey(line) === key)
            ? lines.map((line) => cartLineKey(line) === key ? { ...line, quantity: Math.min(maxQuantity, line.quantity + 1) } : line)
            : [...lines, { ...variant, quantity: 1 }],
        };
      });
      useCartDrawer.getState().setOpen(true);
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
      set({ lines: [] });
      useCartDrawer.getState().setOpen(false);
    },
  }),
  {
    name: cartStorageKey,
    storage: createJSONStorage(() => localStorage),
    partialize: ({ lines }) => ({ lines }),
    merge: (persisted, current) => {
      const lines = (persisted as Pick<CartState, "lines"> | undefined)?.lines;
      return { ...current, lines: Array.isArray(lines) ? normalizeCartLines(lines) : [] };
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
