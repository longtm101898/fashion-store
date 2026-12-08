import { getProduct, productColors, type Size } from "./catalog";
import type { Currency } from "./store";

export type CartVariant = { productId: string; size: Size; color: string };
export type CartLine = CartVariant & { quantity: number };
export const maxQuantity = 99;
export const cartLineKey = ({ productId, size, color }: CartVariant) => `${productId}:${size}:${color}`;

export function resolveVariant({ productId, size, color }: CartVariant) {
  const product = getProduct(productId);
  if (!product?.sizes.includes(size)) return null;
  const colors = productColors(product);
  const index = colors.findIndex((choice) => choice.id === color);
  return index < 0 ? null : { product, color: colors[index], alternate: index > 0 };
}

function normalizeQuantity(quantity: number) {
  return Number.isInteger(quantity) && quantity >= 1 ? Math.min(quantity, maxQuantity) : 0;
}

export function normalizeCartLines(lines: readonly CartLine[]) {
  return lines.flatMap((line) => {
    const quantity = line && normalizeQuantity(line.quantity);
    return quantity && resolveVariant(line) ? [{ ...line, quantity }] : [];
  });
}

export function cartSubtotal(lines: readonly CartLine[], currency: Currency) {
  return lines.reduce((sum, line) => {
    const variant = resolveVariant(line);
    return variant ? sum + variant.product.price[currency] * normalizeQuantity(line.quantity) : sum;
  }, 0);
}

const shipping = {
  standard: { VND: 30000, USD: 2 },
  express: { VND: 60000, USD: 4 },
  tracked: { VND: 250000, USD: 12 },
} as const;

export type Destination = "vn" | "international";
export type ShippingMethod = keyof typeof shipping;
export const freeStandard = { VND: 1500000, USD: 60 } as const;
export const promoCode = "LTM10";

export function readPromo(code: unknown) {
  return typeof code === "string" && code.trim().toUpperCase() === promoCode ? promoCode : null;
}

export function promoDiscount(subtotal: number, code: string | null, currency: Currency) {
  const scale = currency === "VND" ? 1 : 100;
  return readPromo(code) ? Math.round(subtotal * scale / 10) / scale : 0;
}

export function shippingOptions(destination: Destination, currency: Currency, subtotal: number) {
  const methods: ShippingMethod[] = destination === "vn" ? ["standard", "express"] : ["tracked"];
  return methods.map((id) => ({
    id,
    fee: id === "standard" && subtotal >= freeStandard[currency] ? 0 : shipping[id][currency],
  }));
}

export const paymentOptions = { VND: ["cod", "vnpay", "momo"], USD: ["card"] } as const;

export const orderIdPattern = /^LTM-[A-F0-9]{8}$/;
