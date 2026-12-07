"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { useSyncExternalStore } from "react";
import { cartLineKey, maxQuantity, resolveVariant, type CartLine, type CartVariant } from "./order";

type CartState = {
  lines: CartLine[];
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  add: (variant: CartVariant) => boolean;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
};

export const useCart = create<CartState>()(persist(
  (set) => ({
    lines: [],
    drawerOpen: false,
    setDrawerOpen: (drawerOpen) => set({ drawerOpen }),
    add: (variant) => {
      if (!resolveVariant(variant)) return false;
      set(({ lines }) => {
        const key = cartLineKey(variant);
        return {
          drawerOpen: true,
          lines: lines.some((line) => cartLineKey(line) === key)
            ? lines.map((line) => cartLineKey(line) === key ? { ...line, quantity: Math.min(maxQuantity, line.quantity + 1) } : line)
            : [...lines, { ...variant, quantity: 1 }],
        };
      });
      return true;
    },
    setQuantity: (key, quantity) => {
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > maxQuantity) return;
      set(({ lines }) => ({ lines: lines.map((line) => cartLineKey(line) === key ? { ...line, quantity } : line) }));
    },
    remove: (key) => set(({ lines }) => ({ lines: lines.filter((line) => cartLineKey(line) !== key) })),
    clear: () => set({ lines: [], drawerOpen: false }),
  }),
  {
    name: "ltm.cart",
    storage: createJSONStorage(() => localStorage),
    partialize: ({ lines }) => ({ lines }),
    skipHydration: true,
  },
));

const subscribe = (notify: () => void) => useCart.persist?.onFinishHydration(notify) ?? (() => {});
const isReady = () => useCart.persist?.hasHydrated() ?? true;

export function useCartReady() {
  return useSyncExternalStore(subscribe, isReady, () => false);
}
