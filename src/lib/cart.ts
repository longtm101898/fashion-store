"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { getProduct, productColors, type Size } from "./catalog";

type CartVariant = { productId: string; size: Size; color: string };
export type CartLine = CartVariant & { quantity: number };
type CartState = { lines: CartLine[]; add: (variant: CartVariant) => boolean };
const cartStorageKey = "ltm.cart";

export const cartLineKey = ({ productId, size, color }: CartVariant) => `${productId}:${size}:${color}`;

function isAvailable({ productId, size, color }: CartVariant) {
  const product = getProduct(productId);
  return !!product && product.sizes.includes(size) && productColors(product).some(({ id }) => id === color);
}

export const useCart = create<CartState>()(persist(
  (set) => ({
    lines: [],
    add: (variant) => {
      if (!isAvailable(variant)) return false;
      void useCart.persist?.rehydrate();
      set(({ lines }) => {
        const key = cartLineKey(variant);
        return { lines: lines.some((line) => cartLineKey(line) === key)
          ? lines.map((line) => cartLineKey(line) === key ? { ...line, quantity: line.quantity + 1 } : line)
          : [...lines, { ...variant, quantity: 1 }] };
      });
      return true;
    },
  }),
  {
    name: cartStorageKey,
    storage: createJSONStorage(() => localStorage),
    partialize: ({ lines }) => ({ lines }),
    merge: (persisted, current) => ({
      ...current,
      lines: (persisted as Pick<CartState, "lines"> | undefined)?.lines ?? [],
    }),
    skipHydration: true,
  },
));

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
