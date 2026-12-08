"use client";

import { useId, useRef, useState } from "react";
import { useCart } from "@/lib/cart";
import { getCheckoutCopy } from "@/lib/checkout-copy";
import { freeStandard, maxQuantity, readPromo } from "@/lib/order";
import { formatPrice } from "@/lib/store";
import { useCurrency } from "./currency";

export function Quantity({ value, onChange, label }: { value: number; onChange: (value: number) => void; label?: string }) {
  const { locale } = useCurrency();
  const copy = getCheckoutCopy(locale);
  return <div className="order-qty" role="group" aria-label={label ?? copy.quantity}>
    <button type="button" aria-label={copy.decrease} aria-disabled={value <= 1} onClick={() => { if (value > 1) onChange(value - 1); }}>−</button>
    <output aria-label={label ?? copy.quantity} aria-atomic="true"><span key={value} className="feedback-enter">{value}</span></output>
    <button type="button" aria-label={copy.increase} aria-disabled={value >= maxQuantity} onClick={() => { if (value < maxQuantity) onChange(value + 1); }}>+</button>
  </div>;
}

export function ShippingProgress({ subtotal }: { subtotal: number }) {
  const { locale, currency } = useCurrency();
  const copy = getCheckoutCopy(locale);
  const threshold = freeStandard[currency];
  const message = subtotal >= threshold ? copy.freeReached : copy.freeProgress(formatPrice(threshold - subtotal, currency, locale));
  const id = useId();
  return <div className="shipping-progress">
    <p id={id} className="order-muted" role="status">{message}</p>
    <progress aria-labelledby={id} value={Math.min(subtotal, threshold)} max={threshold} />
  </div>;
}

export function PromoCode() {
  const { locale } = useCurrency();
  const copy = getCheckoutCopy(locale);
  const promo = useCart((state) => state.promo);
  const setPromo = useCart((state) => state.setPromo);
  const input = useRef<HTMLInputElement>(null);
  const [invalid, setInvalid] = useState(false);
  const id = useId();

  function apply() {
    const code = readPromo(input.current?.value);
    setInvalid(!code);
    if (code) setPromo(code);
    else input.current?.focus();
  }

  return <details className="promo-code">
    <summary>{copy.promo}{promo && ` · ${promo}`}</summary>
    <label className="sr-only" htmlFor={id}>{copy.promo}</label>
    <div className="promo-fields">
      <input ref={input} id={id} maxLength={32} spellCheck={false} autoComplete="off" aria-invalid={invalid || undefined}
        aria-describedby={`${id}-status`} onChange={() => setInvalid(false)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); apply(); } }} />
      <button type="button" className="button button-outline" onClick={apply}>{copy.applyPromo}</button>
    </div>
    <p id={`${id}-status`} role="status" className={invalid ? "field-error" : "order-muted"}>{invalid ? copy.invalidPromo : promo ? copy.appliedPromo : null}</p>
    {promo && <button type="button" className="order-remove" onClick={() => { setInvalid(false); setPromo(null); input.current?.focus(); }}>{copy.removePromo}</button>}
  </details>;
}
