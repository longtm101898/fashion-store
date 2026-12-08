"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useCart, useCartReady } from "@/lib/cart";
import { getCheckoutCopy } from "@/lib/checkout-copy";
import { getDictionary } from "@/lib/dictionary";
import { cartSubtotal, paymentOptions, shippingOptions, type Destination, type ShippingMethod } from "@/lib/order";
import { formatPrice, type Currency, type Locale } from "@/lib/store";
import { OrderHeading, OrderTotals } from "./cart-view";
import { useCurrency } from "./currency";
import { PromoCode } from "./order-controls";

type Copy = ReturnType<typeof getCheckoutCopy>;
type Field = { name: "fullName" | "email" | "phone" | "street" | "ward" | "province" | "country" | "city" | "region" | "postal"; autoComplete: string; type?: "email" | "tel"; optional?: boolean };
const contact: Field[] = [
  { name: "fullName", autoComplete: "name" },
  { name: "email", autoComplete: "email", type: "email" },
  { name: "phone", autoComplete: "tel", type: "tel" },
];
const street: Field = { name: "street", autoComplete: "street-address" };
const addresses: Record<Destination, Field[]> = {
  vn: [street, { name: "ward", autoComplete: "address-level3" }, { name: "province", autoComplete: "address-level1" }],
  international: [
    { name: "country", autoComplete: "country-name" }, street,
    { name: "city", autoComplete: "address-level2" }, { name: "region", autoComplete: "address-level1", optional: true },
    { name: "postal", autoComplete: "postal-code", optional: true },
  ],
};
type Errors = Partial<Record<keyof Copy, string>>;
type Payment = (typeof paymentOptions)[Currency][number];

function CheckoutField({ field, copy, error, onEdit }: { field: Field; copy: Copy; error?: string; onEdit: (name: keyof Copy) => void }) {
  const id = `checkout-${field.name}`;
  return <div className="checkout-field">
    <label htmlFor={id}>{copy[field.name]}</label>
    <input id={id} name={field.name} type={field.type ?? "text"} autoComplete={field.autoComplete} maxLength={field.type === "email" ? 254 : 160}
      required={!field.optional} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} onChange={error ? () => onEdit(field.name) : undefined} />
    {error && <p id={`${id}-error`} className="field-error">{error}</p>}
  </div>;
}

export function CheckoutForm({ locale }: { locale: Locale }) {
  const copy = getCheckoutCopy(locale);
  const { currency } = useCurrency();
  const router = useRouter();
  const lines = useCart((state) => state.lines);
  const clear = useCart((state) => state.clear);
  const ready = useCartReady();
  const [destination, setDestination] = useState<Destination>(locale === "vi" ? "vn" : "international");
  const [shippingChoice, setShippingChoice] = useState<ShippingMethod>("standard");
  const [paymentChoice, setPaymentChoice] = useState<Payment>("cod");
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const summary = useRef<HTMLDivElement>(null);
  const focusErrors = useRef(false);
  const subtotal = cartSubtotal(lines, currency);
  const delivery = shippingOptions(destination, currency, subtotal);
  const shipping = delivery.find(({ id }) => id === shippingChoice) ?? delivery[0];
  const payments: readonly Payment[] = paymentOptions[currency];
  const payment = payments.includes(paymentChoice) ? paymentChoice : payments[0];
  const fields = addresses[destination];
  const errorsToShow = [...contact, ...fields].filter(({ name }) => errors[name]);

  useEffect(() => {
    if (focusErrors.current) {
      summary.current?.focus();
      focusErrors.current = false;
    }
  }, [errors]);

  const clearError = (name: keyof Copy) => setErrors((current) => ({ ...current, [name]: undefined }));

  function placeOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || !ready || !subtotal) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const next: Errors = {};
    for (const { name, optional } of [...contact, ...fields]) {
      const value = String(data.get(name) ?? "").trim();
      if (!optional && !value) next[name] = copy.required;
      else if (name === "email" && (form.elements.namedItem(name) as HTMLInputElement).validity.typeMismatch) next[name] = copy.invalidEmail;
      else if (name === "phone" && (!/^\+?[\d().\s-]+$/.test(value) || !/^\d{7,15}$/.test(value.replace(/\D/g, "")))) next[name] = copy.invalidPhone;
    }
    if (Object.keys(next).length) {
      focusErrors.current = true;
      setErrors(next);
      return;
    }
    const token = crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8, "0").toUpperCase();
    setSubmitting(true);
    clear();
    router.replace(`/${locale}/checkout/confirmation?order=LTM-${token}`);
  }

  return <main id="content" tabIndex={-1} className="section-shell order-page">
    <OrderHeading title={copy.checkout} />
    {!ready || submitting ? <p role="status">{copy.loading}</p> : !subtotal ? <>
      <p>{getDictionary(locale).bagEmpty}</p>
      <Link className="button button-outline order-back" href={`/${locale}/shop`}>{copy.continueShop}</Link>
    </> : <>
      <p className="checkout-demo">{copy.demo}</p>
      <form className="order-layout checkout-layout" onSubmit={placeOrder} method="post" noValidate>
        <div>
          <p className="order-muted checkout-required">{copy.requiredNote}</p>
          {errorsToShow.length > 0 && <div ref={summary} className="checkout-errors" tabIndex={-1} role="group" aria-labelledby="checkout-error-title">
            <p id="checkout-error-title">{copy.checkFields}</p>
            <ul>{errorsToShow.map(({ name }) => <li key={name}><a href={`#checkout-${name}`}>{copy[name]}: {errors[name]}</a></li>)}</ul>
          </div>}
          <fieldset className="checkout-section">
            <legend>{copy.contact}</legend>
            <div className="checkout-fields">{contact.map((field) => <CheckoutField key={field.name} field={field} copy={copy} error={errors[field.name]} onEdit={clearError} />)}</div>
          </fieldset>
          <fieldset className="checkout-section">
            <legend>{copy.address}</legend>
            <div className="checkout-fields">
              <div className="checkout-field">
                <label htmlFor="checkout-destination">{copy.destination}</label>
                <select id="checkout-destination" value={destination} onChange={(event) => {
                  setDestination(event.target.value === "vn" ? "vn" : "international");
                  setErrors(({ fullName, email, phone }) => ({ fullName, email, phone }));
                }}>
                  <option value="vn">{copy.vn}</option><option value="international">{copy.international}</option>
                </select>
              </div>
              {fields.map((field) => <CheckoutField key={field.name} field={field} copy={copy} error={errors[field.name]} onEdit={clearError} />)}
            </div>
          </fieldset>
          <fieldset className="checkout-section">
            <legend>{copy.shippingMethod}</legend>
            <div className="checkout-choices">{delivery.map(({ id, fee }) => <label key={id} className="checkout-choice">
              <input type="radio" name="shipping" value={id} checked={id === shipping.id} onChange={() => setShippingChoice(id)} />
              <span>{copy[id]}</span><strong>{fee === 0 ? copy.free : formatPrice(fee, currency, locale)}</strong>
            </label>)}</div>
          </fieldset>
          <fieldset className="checkout-section">
            <legend>{copy.paymentMethod} ({currency})</legend>
            <div className="checkout-choices">{payments.map((id) => <label key={id} className="checkout-choice">
              <input type="radio" name="payment" value={id} checked={id === payment} onChange={() => setPaymentChoice(id)} />
              <span>{copy[id]}</span>
            </label>)}</div>
          </fieldset>
        </div>
        <aside className="order-summary">
          <h2>{copy.summary}</h2>
          <OrderTotals subtotal={subtotal} shipping={shipping.fee} />
          <PromoCode />
          <button type="submit" className="button button-primary">{copy.placeOrder}</button>
          <Link className="editorial-link" href={`/${locale}/cart`}>{copy.viewCart} <span aria-hidden="true">↗</span></Link>
        </aside>
      </form>
    </>}
  </main>;
}
