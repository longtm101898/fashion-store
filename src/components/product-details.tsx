"use client";

import Image from "next/image";
import Link from "next/link";
import { useId, useRef, useState, type FormEvent } from "react";
import { useCart } from "@/lib/cart";
import { productAlt, productColors, productImage, sizes, type Product, type Size } from "@/lib/catalog";
import { getCommerceCopy } from "@/lib/commerce-copy";
import { getDictionary } from "@/lib/dictionary";
import { getFittingCopy } from "@/lib/fitting-copy";
import { measurements, sizeGuide, suggestSize } from "@/lib/sizing";
import type { Locale } from "@/lib/store";
import { fittingPath } from "@/lib/try-on";
import { Price } from "./currency";

const views = ["front", "closeup"] as const;
type View = (typeof views)[number];

export function SizeGuide({ locale, available, onSelect, open }: { locale: Locale; available: readonly Size[]; onSelect: (size: Size) => void; open?: boolean }) {
  const copy = getCommerceCopy(locale);
  const note = useId();
  const height = useRef<HTMLInputElement>(null);
  const weight = useRef<HTMLInputElement>(null);
  const [suggestion, setSuggestion] = useState<Size | null | undefined>(undefined);

  function recommend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSuggestion(suggestSize(height.current?.valueAsNumber ?? NaN, weight.current?.valueAsNumber ?? NaN));
  }

  return (
    <details className="size-guide" open={open}>
      <summary>{copy.sizeGuide}</summary>
      <div className="size-guide-body">
        <table>
          <caption>{copy.guideCaption}</caption>
          <thead><tr>{(["size", "chest", "waist", "hip"] as const).map((column) => <th key={column} scope="col">{copy[column]}</th>)}</tr></thead>
          <tbody>{sizes.map((size) => <tr key={size}><th scope="row">{size}</th><td>{sizeGuide[size].chest}</td><td>{sizeGuide[size].waist}</td><td>{sizeGuide[size].hip}</td></tr>)}</tbody>
        </table>
        <form onSubmit={recommend} aria-describedby={note} noValidate onChange={() => setSuggestion(undefined)}>
          <p id={note}>{copy.recommendationNote}</p>
          <div className="price-fields">
            {(["height", "weight"] as const).map((unit) => <label className="control-label" key={unit}>{copy[unit]}<input ref={unit === "height" ? height : weight} type="number" min={measurements[unit].min} max={measurements[unit].max} step="any" required aria-invalid={suggestion === null || undefined} /></label>)}
          </div>
          <button className="button button-outline" type="submit">{copy.recommend}</button>
          <p className={suggestion === null ? "field-error" : undefined} role="status">
            {suggestion === null ? copy.invalidMeasurement : suggestion && <>{copy.recommended} <strong>{suggestion}</strong>{!available.includes(suggestion) && ` · ${copy.unavailable}`}</>}
          </p>
          {suggestion && available.includes(suggestion) && <button type="button" className="button button-outline" onClick={() => onSelect(suggestion)}>{copy.useSuggested}</button>}
        </form>
      </div>
    </details>
  );
}

export function ProductDetails({ product, locale }: { product: Product; locale: Locale }) {
  const dictionary = getDictionary(locale);
  const copy = getCommerceCopy(locale);
  const fitting = getFittingCopy(locale);
  const add = useCart((state) => state.add);
  const [view, setView] = useState<View>("front");
  const [selectedColor, setSelectedColor] = useState(0);
  const [selectedSize, setSelectedSize] = useState<Size | null>(null);
  const [feedback, setFeedback] = useState<"size" | "added" | null>(null);
  const firstSize = useRef<HTMLInputElement>(null);
  const feedbackId = useId();
  const colors = productColors(product);
  const color = colors[selectedColor];
  const image = productImage(product.id, selectedColor !== 0);
  const alt = productAlt(product, locale, selectedColor !== 0);
  const name = product.name[locale];

  function pickSize(size: Size) {
    setSelectedSize(size);
    setFeedback(null);
  }

  function addToBag(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedSize) {
      setFeedback("size");
      firstSize.current?.focus();
      return;
    }
    if (add({ productId: product.id, size: selectedSize, color: color.id })) setFeedback("added");
  }

  return (
    <div className="pdp-layout">
      <section className="gallery" aria-label={copy.productView}>
        <figure className={`gallery-frame gallery-${view}`}>
          <Image src={image} alt={alt} width={480} height={640} loading="eager" fetchPriority="high" />
          <figcaption className="eyebrow">FIG. 0{views.indexOf(view) + 1} / {copy[view]}</figcaption>
        </figure>
        <div className="gallery-options">
          {views.map((item) => <button key={item} type="button" aria-label={copy[item]} aria-pressed={view === item} onClick={() => setView(item)} className={`gallery-option gallery-${item}`}>
            <span className="gallery-thumb"><Image src={image} alt={alt} width={48} height={64} /></span>
            <span>{copy[item]}</span>
          </button>)}
        </div>
      </section>
      <section className="pdp-summary" aria-labelledby="product-title">
        <p className="accent eyebrow">{copy.sample} · {dictionary[product.tryOnCategory]}</p>
        <h1 id="product-title">{name}</h1>
        <div className="pdp-price"><Price amounts={product.price} /></div>
        <p className="product-note">{copy.sampleProduct}</p>

        <form onSubmit={addToBag} noValidate className="product-options">
          <fieldset>
            <legend>{copy.color}: <strong>{color.name[locale]}</strong></legend>
            <div className="option-list">
              {colors.map((choice, index) => <label className="variant-option" key={choice.id}>
                <input type="radio" name="product-color" checked={selectedColor === index} onChange={() => { setSelectedColor(index); setFeedback(null); }} />
                <span><i aria-hidden="true" style={{ backgroundColor: choice.tone }} />{choice.name[locale]}</span>
              </label>)}
            </div>
          </fieldset>
          <fieldset>
            <legend>{copy.chooseSize}</legend>
            <div className="option-list">
              {product.sizes.map((size, index) => <label className="variant-option size-option" key={size}>
                <input ref={index === 0 ? firstSize : undefined} type="radio" name="product-size" required checked={selectedSize === size} aria-invalid={feedback === "size" || undefined} aria-describedby={feedback === "size" ? feedbackId : undefined} onChange={() => pickSize(size)} />
                <span>{size}</span>
              </label>)}
            </div>
          </fieldset>
          <div className="pdp-actions">
            <Link className="button button-primary" href={`/${locale}${fittingPath}?product=${product.id}&color=${color.id}`} aria-describedby="pdp-try-on-note">{dictionary.heroSecondary} <span aria-hidden="true">↗</span></Link>
            <button className="button button-ink" type="submit">{copy.addToBag}</button>
          </div>
          <p id={feedbackId} className={feedback === "size" ? "field-error" : "confirmation"} role="status">{feedback === "size" ? copy.choosePrompt : feedback === "added" ? copy.added : ""}</p>
        </form>
        <p id="pdp-try-on-note" className="product-note">{fitting.previewNote}</p>
        <SizeGuide locale={locale} available={product.sizes} onSelect={pickSize} />
      </section>
    </div>
  );
}
