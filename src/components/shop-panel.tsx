"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { useCart } from "@/lib/cart";
import { catalog, productAlt, productColors, productImage, productPath, sizes, tryOnCategories, type Product, type Size } from "@/lib/catalog";
import { getCommerceCopy } from "@/lib/commerce-copy";
import { getDictionary } from "@/lib/dictionary";
import { catalogColors, filterAndSort, readCategory, sortOptions, type ShopQuery } from "@/lib/shop";
import type { Currency, Locale } from "@/lib/store";
import { Price, useCurrency } from "./currency";
import { closeModal, openModal, wrapDialogFocus } from "./dialog-focus";
import { ProductCard } from "./product-card";

const emptyRange = { minimum: "", maximum: "" };
type FilterParam = "q" | "category" | "size" | "color" | "min" | "max" | "sort" | "currency";

function updateUrl(fields: Partial<Record<FilterParam, string>>) {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(fields)) {
    if (value.trim()) url.searchParams.set(key, value.trim());
    else url.searchParams.delete(key);
  }
  if (url.href !== window.location.href) window.history.replaceState(null, "", url);
}

function updatePriceUrl(range: typeof emptyRange, currency: Currency) {
  updateUrl({ min: range.minimum, max: range.maximum, currency: range.minimum || range.maximum ? currency : "" });
}

type Preview = { product: Product; color: number; session: number };

function QuickView({ preview, locale }: { preview: Preview | null; locale: Locale }) {
  const dictionary = getDictionary(locale);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (preview && element && !element.open) openModal(element);
  }, [preview]);

  function close() {
    closeModal(dialog.current);
  }

  return <dialog ref={dialog} className="quick-view" aria-labelledby="quick-title" onKeyDown={wrapDialogFocus}
    onCancel={(event) => { event.preventDefault(); close(); }} onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
    {preview && <div className="quick-view-inner">
      <button type="button" className="utility quick-close" aria-label={dictionary.close} onClick={close}><span aria-hidden="true">×</span></button>
      <QuickPurchase key={preview.session} preview={preview} locale={locale} onClose={close} />
    </div>}
  </dialog>;
}

function QuickPurchase({ preview, locale, onClose }: { preview: Preview; locale: Locale; onClose: () => void }) {
  const { product } = preview;
  const copy = getCommerceCopy(locale);
  const add = useCart((state) => state.add);
  const [color, setColor] = useState(preview.color);
  const [size, setSize] = useState<Size | null>(null);
  const [invalid, setInvalid] = useState(false);
  const error = useId();
  const firstSize = useRef<HTMLInputElement>(null);
  const colors = productColors(product);
  return <>
    <Image src={productImage(product.id, color > 0)} alt={productAlt(product, locale, color > 0)} width={480} height={640} />
    <div className="quick-copy">
      <p className="accent eyebrow">{copy.quickView}</p>
      <p className="dialog-title" id="quick-title">{product.name[locale]}</p>
      <Price amounts={product.price} />
      <form className="product-options" onSubmit={(event) => {
        event.preventDefault();
        if (!size) { setInvalid(true); firstSize.current?.focus(); return; }
        onClose();
        add({ productId: product.id, color: colors[color].id, size });
      }}>
        <fieldset><legend>{copy.color}</legend><div className="option-list">
          {colors.map((option, index) => <label className="variant-option" key={option.id}>
            <input className="sr-only" type="radio" name="quick-color" checked={color === index} onChange={() => setColor(index)} />
            <span><i aria-hidden="true" style={{ backgroundColor: option.tone }} />{option.name[locale]}</span>
          </label>)}
        </div></fieldset>
        <fieldset><legend>{copy.chooseSize}</legend><div className="option-list">
          {product.sizes.map((option, index) => <label className="variant-option" key={option}>
            <input className="sr-only" ref={index === 0 ? firstSize : undefined} type="radio" name="quick-size" checked={size === option}
              aria-describedby={invalid ? error : undefined} onChange={() => { setSize(option); setInvalid(false); }} />
            <span>{option}</span>
          </label>)}
        </div></fieldset>
        {invalid && <p id={error} role="alert" className="field-error">{copy.choosePrompt}</p>}
        <button type="submit" className="button button-primary">{copy.addToCart}</button>
        <Link className="button button-outline" href={productPath(locale, product, color)} onClick={onClose}>{copy.detail} <span aria-hidden="true">↗</span></Link>
      </form>
    </div>
  </>;
}

export function ShopPanel({ locale, initial }: { locale: Locale; initial: ShopQuery }) {
  const copy = getCommerceCopy(locale);
  const dictionary = getDictionary(locale);
  const { currency, ready } = useCurrency();
  const [query, setQuery] = useState(initial.query);
  const [category, setCategory] = useState(initial.category);
  const [size, setSize] = useState(initial.size);
  const [color, setColor] = useState(initial.color);
  const [ranges, setRanges] = useState<Partial<Record<Currency, typeof emptyRange>>>({});
  const [initialPriceCurrency, setInitialPriceCurrency] = useState<Currency | null>(null);
  const [sort, setSort] = useState(initial.sort);
  const [selected, setSelected] = useState<Preview | null>(null);
  const filters = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const media = matchMedia("(min-width: 741px)");
    function sync() { if (filters.current) filters.current.open = media.matches; }
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  if (ready && initialPriceCurrency === null) setInitialPriceCurrency(currency);
  const rangeCurrency = initial.priceCurrency ?? initialPriceCurrency ?? currency;
  const range = ranges[currency] ?? (currency === rangeCurrency ? initial.range : emptyRange);
  useEffect(() => {
    if (ready) updatePriceUrl(range, currency);
  }, [ready, range, currency]);
  const minimum = range.minimum === "" ? undefined : Number(range.minimum);
  const maximum = range.maximum === "" ? undefined : Number(range.maximum);
  const invalidRange = (minimum !== undefined && (!Number.isFinite(minimum) || minimum < 0))
    || (maximum !== undefined && (!Number.isFinite(maximum) || maximum < (minimum ?? 0)));
  const products = invalidRange ? [] : filterAndSort(catalog, { query, category, size, color, minimum, maximum }, sort, currency, locale);

  function updatePrice(bound: keyof typeof emptyRange, value: string) {
    const nextRange = { ...range, [bound]: value };
    setRanges({ ...ranges, [currency]: nextRange });
    updatePriceUrl(nextRange, currency);
  }

  function clear(nextCategory: typeof category = "") {
    setQuery(""); setCategory(nextCategory); setSize(""); setColor(""); setSort("featured");
    setRanges({ VND: emptyRange, USD: emptyRange });
    updateUrl({ q: "", category: nextCategory, size: "", color: "", min: "", max: "", currency: "", sort: "" });
  }

  const chips: { id: string; label: string; remove: () => void }[] = [];
  if (query.trim()) chips.push({ id: "q", label: query.trim(), remove: () => { setQuery(""); updateUrl({ q: "" }); } });
  if (category) chips.push({ id: "category", label: dictionary[category], remove: () => { setCategory(""); updateUrl({ category: "" }); } });
  if (size) chips.push({ id: "size", label: size, remove: () => { setSize(""); updateUrl({ size: "" }); } });
  if (color) chips.push({ id: "color", label: catalogColors(catalog, locale).find((item) => item.id === color)?.name[locale] ?? color, remove: () => { setColor(""); updateUrl({ color: "" }); } });
  for (const bound of ["minimum", "maximum"] as const) {
    if (range[bound]) chips.push({ id: bound, label: `${copy[bound]}: ${range[bound]} ${currency}`,
      remove: () => updatePrice(bound, "") });
  }
  if (sort !== "featured") chips.push({ id: "sort", label: copy[sort], remove: () => { setSort("featured"); updateUrl({ sort: "" }); } });

  return (
    <main className="commerce-page" id="content" tabIndex={-1}>
      <div className="commerce-intro">
        <div className="section-shell">
          <nav className="breadcrumbs" aria-label={dictionary.menu}><Link href={`/${locale}`}>{dictionary.home}</Link><span aria-hidden="true">/</span><span aria-current="page">{dictionary.shop}</span></nav>
          <p className="eyebrow accent">{copy.sample}</p>
          <h1>{copy.shopHeading}</h1>
          <p>{copy.shopDescription}</p>
        </div>
      </div>
      <div className="section-shell shop-layout">
        <details ref={filters} className="shop-filters">
          <summary>{copy.filters}{chips.length > 0 && <span className="filter-count"> ({chips.length})</span>}</summary>
          <div className="filter-fields">
            <label className="control-label">{copy.searchShop}<input type="search" maxLength={120} value={query} onChange={(event) => { const q = event.currentTarget.value; setQuery(q); updateUrl({ q }); }} /></label>
            <label className="control-label">{copy.category}<select value={category} onChange={(event) => { const category = readCategory(event.currentTarget.value); setCategory(category); updateUrl({ category }); }}><option value="">{copy.all}</option>{tryOnCategories.map((item) => <option key={item} value={item}>{dictionary[item]}</option>)}</select></label>
            <label className="control-label">{copy.size}<select value={size} onChange={(event) => { const value = event.currentTarget.value; const size = sizes.find((item) => item === value) ?? ""; setSize(size); updateUrl({ size }); }}><option value="">{copy.all}</option>{sizes.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label className="control-label">{copy.color}<select value={color} onChange={(event) => { const color = event.currentTarget.value; setColor(color); updateUrl({ color }); }}><option value="">{copy.all}</option>{catalogColors(catalog, locale).map((item) => <option key={item.id} value={item.id}>{item.name[locale]}</option>)}</select></label>
            <fieldset className="price-filter">
              <legend>{copy.price} ({currency})</legend>
              <div className="price-fields">
                {(["minimum", "maximum"] as const).map((bound) => <label className="control-label" key={bound}>{copy[bound]}<input type="number" min="0" step="any" value={range[bound]} aria-invalid={invalidRange || undefined} aria-describedby={invalidRange ? "price-error" : undefined} onChange={(event) => updatePrice(bound, event.currentTarget.value)} /></label>)}
              </div>
              {invalidRange && <p id="price-error" className="field-error" role="alert">{copy.priceError}</p>}
            </fieldset>
            {products.length > 0 && <button type="button" className="button button-outline clear-filters" onClick={() => clear()}>{copy.clear}</button>}
          </div>
        </details>
        <section className="shop-results" aria-label={dictionary.shop}>
          <div className="shop-toolbar">
            <p role="status">{products.length} {dictionary.products}</p>
            <label className="control-label">{copy.sort}<select value={sort} onChange={(event) => { const value = event.currentTarget.value; const sort = sortOptions.find((option) => option === value) ?? "featured"; setSort(sort); updateUrl({ sort: sort === "featured" ? "" : sort }); }}>{sortOptions.map((option) => <option key={option} value={option}>{copy[option]}</option>)}</select></label>
          </div>
          {chips.length > 0 && <ul className="filter-chips">{chips.map((chip) => <li key={chip.id}><button type="button" aria-label={`${copy.removeFilter}: ${chip.label}`}
            onClick={chip.remove}>{chip.label} <span aria-hidden="true">×</span></button></li>)}</ul>}
          {products.length ? <div className="product-grid shop-grid">{products.map((product) => <ProductCard key={product.id} product={product} locale={locale} heading="h2" onQuickView={(item, previewColor) => setSelected((previous) => ({ product: item, color: previewColor, session: (previous?.session ?? 0) + 1 }))} />)}</div> :
            <div className="empty-results">
              <p>{invalidRange ? copy.priceError : copy.noResults}</p>
              <button type="button" className="button button-primary" onClick={() => clear()}>{copy.clear}</button>
              <nav aria-label={copy.category}>{tryOnCategories.map((item) =>
                <Link key={item} className="editorial-link" href={`/${locale}/shop?category=${item}`} onClick={(event) => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  event.preventDefault(); clear(item);
                }}>{dictionary[item]}</Link>)}</nav>
            </div>}
        </section>
      </div>
      <QuickView preview={selected} locale={locale} />
    </main>
  );
}
