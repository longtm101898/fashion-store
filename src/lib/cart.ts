"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { getProduct, productColors, type Size } from "./catalog";

type CartVariant = { productId: string; size: Size; color: string };
export type CartLine = CartVariant & { quantity: number };
type CartState = { lines: CartLine[]; add: (variant: CartVariant) => boolean };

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
    name: "ltm.cart",
    storage: createJSONStorage(() => localStorage),
    partialize: ({ lines }) => ({ lines }),
    skipHydration: true,
  },
));
