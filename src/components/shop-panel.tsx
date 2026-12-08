"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { catalog, productAlt, productImage, sizes, tryOnCategories, type Product } from "@/lib/catalog";
import { getCommerceCopy } from "@/lib/commerce-copy";
import { getDictionary } from "@/lib/dictionary";
import { catalogColors, filterAndSort, readCategory, sortOptions, type ShopFilters, type Sort } from "@/lib/shop";
import type { Currency, Locale } from "@/lib/store";
import { Price, useCurrency } from "./currency";
import { wrapDialogFocus } from "./dialog-focus";
import { ProductCard } from "./product-card";

const emptyRange = { minimum: "", maximum: "" };

function QuickView({ product, locale, onClose }: { product: Product | null; locale: Locale; onClose: () => void }) {
  const copy = getCommerceCopy(locale);
  const dictionary = getDictionary(locale);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (product && !dialog.current?.open) dialog.current?.showModal();
  }, [product]);

  return (
    <dialog ref={dialog} className="quick-view" aria-labelledby="quick-title" onKeyDown={wrapDialogFocus} onClose={onClose} onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      {product && <div className="quick-view-inner">
        <button type="button" className="utility quick-close" aria-label={dictionary.close} onClick={() => dialog.current?.close()}><span aria-hidden="true">×</span></button>
        <Image src={productImage(product.id)} alt={productAlt(product, locale)} width={480} height={640} />
        <div className="quick-copy">
          <p className="accent eyebrow">{copy.quickView}</p>
          <p className="dialog-title" id="quick-title">{product.name[locale]}</p>
          <Price amounts={product.price} />
          <dl><div><dt>{copy.color}</dt><dd>{product.color[locale]}</dd></div><div><dt>{copy.size}</dt><dd>{product.sizes.join(" / ")}</dd></div></dl>
          <Link className="button button-primary" href={`/${locale}/shop/${product.id}`} onClick={() => dialog.current?.close()}>{copy.detail} <span aria-hidden="true">↗</span></Link>
        </div>
      </div>}
    </dialog>
  );
}

export function ShopPanel({ locale, initialQuery, initialCategory }: { locale: Locale; initialQuery: string; initialCategory: ShopFilters["category"] }) {
  const copy = getCommerceCopy(locale);
  const dictionary = getDictionary(locale);
  const { currency } = useCurrency();
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory);
  const [size, setSize] = useState<ShopFilters["size"]>("");
  const [color, setColor] = useState("");
  const [ranges, setRanges] = useState<Partial<Record<Currency, typeof emptyRange>>>({});
  const [sort, setSort] = useState<Sort>("featured");
  const [selected, setSelected] = useState<Product | null>(null);
  const range = ranges[currency] ?? emptyRange;
  const minimum = range.minimum === "" ? undefined : Number(range.minimum);
  const maximum = range.maximum === "" ? undefined : Number(range.maximum);
  const invalidRange = (minimum !== undefined && (!Number.isFinite(minimum) || minimum < 0))
    || (maximum !== undefined && (!Number.isFinite(maximum) || maximum < (minimum ?? 0)));
  const products = invalidRange ? [] : filterAndSort(catalog, { query, category, size, color, minimum, maximum }, sort, currency, locale);

  function updateUrl(field: "q" | "category", value: string) {
    const url = new URL(window.location.href);
    if (value.trim()) url.searchParams.set(field, value.trim());
    else url.searchParams.delete(field);
    window.history.replaceState(null, "", url);
  }

  function clear() {
    setQuery(""); setCategory(""); setSize(""); setColor(""); setRanges({});
    updateUrl("q", ""); updateUrl("category", "");
  }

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
        <details className="shop-filters" open>
          <summary>{copy.filters}</summary>
          <div className="filter-fields">
            <label className="control-label">{copy.searchShop}<input type="search" maxLength={120} value={query} onChange={(event) => { setQuery(event.currentTarget.value); updateUrl("q", event.currentTarget.value); }} /></label>
            <label className="control-label">{copy.category}<select value={category} onChange={(event) => { const value = readCategory(event.currentTarget.value); setCategory(value); updateUrl("category", value); }}><option value="">{copy.all}</option>{tryOnCategories.map((item) => <option key={item} value={item}>{dictionary[item]}</option>)}</select></label>
            <label className="control-label">{copy.size}<select value={size} onChange={(event) => setSize(sizes.find((item) => item === event.currentTarget.value) ?? "")}><option value="">{copy.all}</option>{sizes.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label className="control-label">{copy.color}<select value={color} onChange={(event) => setColor(event.currentTarget.value)}><option value="">{copy.all}</option>{catalogColors(catalog, locale).map((item) => <option key={item.id} value={item.id}>{item.name[locale]}</option>)}</select></label>
            <fieldset className="price-filter">
              <legend>{copy.price} ({currency})</legend>
              <div className="price-fields">
                {(["minimum", "maximum"] as const).map((bound) => <label className="control-label" key={bound}>{copy[bound]}<input type="number" min="0" step="any" value={range[bound]} aria-invalid={invalidRange || undefined} aria-describedby={invalidRange ? "price-error" : undefined} onChange={(event) => setRanges({ ...ranges, [currency]: { ...range, [bound]: event.currentTarget.value } })} /></label>)}
              </div>
              {invalidRange && <p id="price-error" className="field-error" role="alert">{copy.priceError}</p>}
            </fieldset>
            <button type="button" className="button button-outline clear-filters" onClick={clear}>{copy.clear}</button>
          </div>
        </details>
        <section className="shop-results" aria-label={dictionary.shop}>
          <div className="shop-toolbar">
            <p role="status">{products.length} {dictionary.products}</p>
            <label className="control-label">{copy.sort}<select value={sort} onChange={(event) => setSort(sortOptions.find((option) => option === event.currentTarget.value) ?? "featured")}>{sortOptions.map((option) => <option key={option} value={option}>{copy[option]}</option>)}</select></label>
          </div>
          {products.length ? <div className="product-grid shop-grid">{products.map((product) => <ProductCard key={product.id} product={product} locale={locale} heading="h2" onQuickView={setSelected} />)}</div> : !invalidRange && <p className="empty-results">{copy.noResults}</p>}
        </section>
      </div>
      <QuickView product={selected} locale={locale} onClose={() => setSelected(null)} />
    </main>
  );
}
