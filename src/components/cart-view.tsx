"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { useCart, useCartDrawer, useCartReady } from "@/lib/cart";
import { productAlt, productImage } from "@/lib/catalog";
import { getCheckoutCopy } from "@/lib/checkout-copy";
import { getCommerceCopy } from "@/lib/commerce-copy";
import { getDictionary } from "@/lib/dictionary";
import { cartLineKey, cartSubtotal, promoDiscount, resolveVariant } from "@/lib/order";
import { formatPrice, type Locale } from "@/lib/store";
import { useCurrency } from "./currency";
import { closeModal, openModal, wrapDialogFocus } from "./dialog-focus";
import { PromoCode, Quantity, ShippingProgress } from "./order-controls";

export function OrderTotals({ subtotal, shipping }: { subtotal: number; shipping?: number }) {
  const { locale, currency } = useCurrency();
  const copy = getCheckoutCopy(locale);
  const promo = useCart((state) => state.promo);
  const discount = promoDiscount(subtotal, promo, currency);
  const price = (amount: number) => formatPrice(amount, currency, locale);
  return <dl className="order-totals" aria-live="polite">
    <div><dt>{copy.subtotal}</dt><dd>{price(subtotal)}</dd></div>
    {discount > 0 && <div><dt>{copy.discount}</dt><dd>−{price(discount)}</dd></div>}
    {shipping !== undefined && <div><dt>{copy.shipping}</dt><dd>{shipping === 0 ? copy.free : price(shipping)}</dd></div>}
    {(shipping !== undefined || discount > 0) && <div className="order-total"><dt>{copy.total}</dt><dd>{price(subtotal - discount + (shipping ?? 0))}</dd></div>}
  </dl>;
}

function CartItems({ onNavigate, afterRemove }: { onNavigate?: () => void; afterRemove?: () => void }) {
  const { locale, currency } = useCurrency();
  const copy = getCheckoutCopy(locale);
  const lines = useCart((state) => state.lines);
  const setQuantity = useCart((state) => state.setQuantity);
  const remove = useCart((state) => state.remove);

  return <ul className="order-items">{lines.map((line) => {
    const variant = resolveVariant(line);
    if (!variant) return null;
    const { product, color, alternate } = variant;
    const key = cartLineKey(line);
    const name = product.name[locale];
    const description = `${color.name[locale]} · ${line.size}`;
    return <li className="order-item" key={key}>
      <Image src={productImage(product.id, alternate)} alt={productAlt(product, locale, alternate)} width={72} height={96} />
      <div>
        <Link className="order-item-name" href={`/${locale}/shop/${product.id}`} onClick={onNavigate}>{name}</Link>
        <p className="order-muted">{description}</p>
        <div className="order-item-controls">
          <Quantity value={line.quantity} onChange={(quantity) => setQuantity(key, quantity)} label={`${copy.quantity}: ${name}, ${description}`} />
          <button type="button" className="order-remove" aria-label={`${copy.remove}: ${name}, ${description}`} onClick={() => { remove(key); afterRemove?.(); }}>{copy.remove}</button>
        </div>
      </div>
      <span className="order-line-price">{formatPrice(product.price[currency] * line.quantity, currency, locale)}</span>
    </li>;
  })}</ul>;
}

export function CartDrawer({ locale }: { locale: Locale }) {
  const copy = getCheckoutCopy(locale);
  const dictionary = getDictionary(locale);
  const { currency } = useCurrency();
  const lines = useCart((state) => state.lines);
  const subtotal = cartSubtotal(lines, currency);
  const setOpen = useCartDrawer((state) => state.setOpen);
  const added = useCartDrawer((state) => state.added);
  const ready = useCartReady();
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const syncDialog = ({ open }: ReturnType<typeof useCartDrawer.getState>) => {
      if (open && !element.open) {
        openModal(element);
        closeButton.current?.focus();
      } else if (!open) closeModal(element);
    };
    syncDialog(useCartDrawer.getState());
    return useCartDrawer.subscribe(syncDialog);
  }, []);

  const close = () => setOpen(false);
  return <dialog ref={dialog} className="cart-drawer" aria-labelledby="cart-drawer-title" onKeyDown={wrapDialogFocus}
    onCancel={(event) => { event.preventDefault(); close(); }} onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
    <div className="cart-drawer-body">
      <div className="cart-drawer-head">
        <div><p className="eyebrow accent">{copy.collection}</p><p className="dialog-title" id="cart-drawer-title">{dictionary.bag}</p>
          <p role="status" className="order-confirmation-inline">{added && ready && lines.length > 0 ? <span className="feedback-enter">{getCommerceCopy(locale).added}</span> : null}</p>
        </div>
        <button ref={closeButton} type="button" className="utility" aria-label={dictionary.close} onClick={close}><span aria-hidden="true">×</span></button>
      </div>
      {!ready ? <p role="status">{copy.loading}</p> : lines.length ? <>
        <ShippingProgress subtotal={subtotal} />
        <CartItems onNavigate={close} afterRemove={() => closeButton.current?.focus()} />
        <div className="cart-drawer-actions">
          <OrderTotals subtotal={subtotal} />
          <PromoCode />
          <Link className="button button-primary" href={`/${locale}/checkout`} onClick={close}>{copy.checkout}</Link>
          <Link className="button button-outline" href={`/${locale}/cart`} onClick={close}>{copy.viewCart}</Link>
        </div>
      </> : <>
        <p>{dictionary.bagEmpty}</p>
        <Link className="button button-primary" href={`/${locale}/shop`} onClick={close}>{copy.continueShop}</Link>
      </>}
    </div>
  </dialog>;
}

export function OrderHeading({ title }: { title: string }) {
  const { locale } = useCurrency();
  return <header className="order-heading"><p className="eyebrow accent">{getCheckoutCopy(locale).collection}</p><h1 tabIndex={-1} id="order-title">{title}</h1></header>;
}

export function CartView({ locale }: { locale: Locale }) {
  const copy = getCheckoutCopy(locale);
  const { currency } = useCurrency();
  const ready = useCartReady();
  const lines = useCart((state) => state.lines);
  const subtotal = cartSubtotal(lines, currency);
  return <main id="content" tabIndex={-1} className="section-shell order-page">
    <OrderHeading title={copy.cart} />
    {ready && lines.length > 0 && <ShippingProgress subtotal={subtotal} />}
    {!ready ? <p role="status">{copy.loading}</p> : lines.length ? <div className="order-layout">
      <CartItems afterRemove={() => document.getElementById("order-title")?.focus()} />
      <aside className="order-summary">
        <h2>{copy.summary}</h2>
        <OrderTotals subtotal={subtotal} />
        <PromoCode />
        <p className="order-muted">{copy.cartNote}</p>
        <Link className="button button-primary" href={`/${locale}/checkout`}>{copy.checkout}</Link>
      </aside>
    </div> : <p role="status">{getDictionary(locale).bagEmpty}</p>}
    {ready && <Link className={lines.length ? "editorial-link order-back" : "button button-primary order-back"} href={`/${locale}/shop`}>{copy.continueShop} <span aria-hidden="true">↗</span></Link>}
  </main>;
}
