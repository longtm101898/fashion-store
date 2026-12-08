import { describe, expect, it } from "vitest";
import { cartSubtotal, maxQuantity, normalizeCartLines, promoDiscount, readPromo, shippingOptions, type CartLine } from "./order";

const blazer: CartLine = { productId: "brick-blazer", color: "ink", size: "M", quantity: 2 };
const shirt: CartLine = { productId: "oat-shirt", color: "oat", size: "M", quantity: 1 };

describe("cart subtotal", () => {
  it("multiplies variant prices by quantity in the selected currency", () => {
    expect(cartSubtotal([blazer, shirt], "VND")).toBe(3370000);
    expect(cartSubtotal([blazer, shirt], "USD")).toBe(136);
  });

  it("ignores invalid or obsolete lines and returns zero for an empty cart", () => {
    expect(cartSubtotal([{ ...blazer, quantity: 1.5 }, { ...shirt, color: "missing" }], "VND")).toBe(0);
    expect(cartSubtotal([], "USD")).toBe(0);
  });

  it("caps oversized saved quantities consistently in cart lines and totals", () => {
    const saved = [{ ...blazer, quantity: 100 }, { ...shirt, quantity: 0 }, { ...shirt, color: "missing" }];
    const normalized = normalizeCartLines(saved);
    expect(normalized).toEqual([{ ...blazer, quantity: maxQuantity }]);
    expect(cartSubtotal(saved, "USD")).toBe(cartSubtotal([blazer], "USD") / 2 * maxQuantity);
    expect(cartSubtotal(normalized, "USD")).toBe(cartSubtotal(saved, "USD"));
  });
});

describe("mock shipping rules", () => {
  it("offers Vietnamese standard and express shipping and waives only standard at the threshold", () => {
    expect(shippingOptions("vn", "VND", 1499999)).toEqual([{ id: "standard", fee: 30000 }, { id: "express", fee: 60000 }]);
    expect(shippingOptions("vn", "VND", 1500000)).toEqual([{ id: "standard", fee: 0 }, { id: "express", fee: 60000 }]);
    expect(shippingOptions("vn", "USD", 59)).toEqual([{ id: "standard", fee: 2 }, { id: "express", fee: 4 }]);
    expect(shippingOptions("vn", "USD", 60)).toEqual([{ id: "standard", fee: 0 }, { id: "express", fee: 4 }]);
  });

  it("offers only tracked shipping outside Vietnam regardless of currency or subtotal", () => {
    expect(shippingOptions("international", "VND", 3000000)).toEqual([{ id: "tracked", fee: 250000 }]);
    expect(shippingOptions("international", "USD", 100)).toEqual([{ id: "tracked", fee: 12 }]);
  });
});

describe("cart promotions", () => {
  it("accepts only the normalized demo code", () => {
    expect(readPromo(" ltm10 ")).toBe("LTM10");
    expect(readPromo("not-a-code")).toBeNull();
    expect(readPromo(null)).toBeNull();
  });

  it("discounts merchandise by 10% in the selected currency", () => {
    expect(promoDiscount(1290000, "LTM10", "VND")).toBe(129000);
    expect(promoDiscount(52.35, "LTM10", "USD")).toBe(5.24);
    expect(promoDiscount(52, null, "USD")).toBe(0);
  });
});
