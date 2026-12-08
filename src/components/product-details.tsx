"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useEffect, useId, useOptimistic, useRef, useState, type FormEvent } from "react";
import { useCart } from "@/lib/cart";
import { productAlt, productColors, productImage, sizes, type Product, type Size } from "@/lib/catalog";
import { getCommerceCopy } from "@/lib/commerce-copy";
import { getDictionary } from "@/lib/dictionary";
import { getFittingCopy } from "@/lib/fitting-copy";
import { freeStandard } from "@/lib/order";
import { getProductSpec } from "@/lib/product-specs";
import { measurements, sizeGuide, suggestSize } from "@/lib/sizing";
import { formatPrice, type Locale } from "@/lib/store";
import { fittingPath } from "@/lib/try-on";
import { Price, useCurrency } from "./currency";
import { Quantity } from "./order-controls";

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
          <tbody>{sizes.filter((size) => available.includes(size)).map((size) => <tr key={size}><th scope="row">{size}</th><td>{sizeGuide[size].chest}</td><td>{sizeGuide[size].waist}</td><td>{sizeGuide[size].hip}</td></tr>)}</tbody>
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

function FabricSpecs({ spec, locale }: { spec: ReturnType<typeof getProductSpec>; locale: Locale }) {
  const copy = getCommerceCopy(locale);
  return <dl className="fabric-specs">
    <div><dt>{copy.composition}</dt><dd>{spec.composition[locale]}</dd></div>
    <div><dt>{copy.fabricWeight}</dt><dd>{spec.gsm} g/m²</dd></div>
    <div><dt>{copy.weave}</dt><dd>{spec.weave[locale]}</dd></div>
    <div><dt>{copy.care}</dt><dd>{spec.care[locale]}</dd></div>
  </dl>;
}

export function ProductDetails({ product, locale, initialColor }: { product: Product; locale: Locale; initialColor: number }) {
  const dictionary = getDictionary(locale);
  const copy = getCommerceCopy(locale);
  const fitting = getFittingCopy(locale);
  const { currency } = useCurrency();
  const spec = getProductSpec(product.id);
  const router = useRouter();
  const add = useCart((state) => state.add);
  const [view, setView] = useState<View>("front");
  const [selectedColor, setSelectedColor] = useOptimistic(initialColor);
  const [selectedSize, setSelectedSize] = useState<Size | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [sticky, setSticky] = useState(false);
  const [sizeError, setSizeError] = useState(false);
  const firstSize = useRef<HTMLInputElement>(null);
  const feedbackId = useId();
  const formId = useId();
  const purchase = useRef<HTMLButtonElement>(null);
  const colors = productColors(product);
  const color = colors[selectedColor];
  const image = productImage(product.id, selectedColor !== 0);
  const alt = productAlt(product, locale, selectedColor !== 0);
  const name = product.name[locale];
  const shipping = copy.freeShipping(formatPrice(freeStandard[currency], currency, locale));
  const payment = currency === "VND" ? copy.payment : copy.card;

  useEffect(() => {
    const button = purchase.current;
    if (!button) return;
    const header = document.querySelector(".site-header");
    let observer: IntersectionObserver;
    function observe() {
      observer?.disconnect();
      const headerHeight = header?.getBoundingClientRect().height ?? 0;
      const pageHeight = document.documentElement.scrollHeight;
      observer = new IntersectionObserver(([entry]) => setSticky(!entry.isIntersecting && entry.boundingClientRect.bottom <= headerHeight),
        { rootMargin: `-${headerHeight}px 0px ${pageHeight}px 0px` });
      observer.observe(button!);
    }
    observe();
    const resize = new ResizeObserver(observe);
    if (header) resize.observe(header);
    return () => {
      resize.disconnect();
      observer.disconnect();
    };
  }, []);

  function pickColor(index: number) {
    const url = new URL(window.location.href);
    url.searchParams.set("color", colors[index].id);
    setSizeError(false);
    startTransition(() => {
      setSelectedColor(index);
      router.replace(`${url.pathname}${url.search}${url.hash}`, { scroll: false });
    });
  }

  function pickSize(size: Size) {
    setSelectedSize(size);
    setSizeError(false);
  }

  function addToBag(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedSize) {
      firstSize.current?.closest("label")?.scrollIntoView({ block: "center" });
      firstSize.current?.focus();
      setSizeError(true);
      return;
    }
    add({ productId: product.id, size: selectedSize, color: color.id }, quantity);
  }

  return (
    <div className="pdp-layout">
      <section className="gallery" aria-label={copy.productView}>
        <figure className={`gallery-frame gallery-${view}`}>
          {view === "front" ? <Image src={image} alt={alt} width={480} height={640} loading="eager" fetchPriority="high" /> :
            <div className="fabric-inspection">
              <svg className="fabric-crop" viewBox="155 172 170 112" role="img" aria-label={alt}>
                <image href={image} width="480" height="640" />
              </svg>
              <p className="eyebrow accent">{copy.inspection}</p>
              <FabricSpecs spec={spec} locale={locale} />
            </div>}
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
        <div className="product-identifiers">
          <span>{copy.sku}: {spec.sku}</span>
          {spec.stock === "in-stock" && <span className="stock-badge">{copy.stock}</span>}
        </div>

        <form id={formId} onSubmit={addToBag} noValidate className="product-options">
          <fieldset>
            <legend>{copy.color}: <strong>{color.name[locale]}</strong></legend>
            <div className="option-list">
              {colors.map((choice, index) => <label className="variant-option" key={choice.id}>
                <input className="sr-only" type="radio" name="product-color" checked={selectedColor === index} onChange={() => pickColor(index)} />
                <span><i aria-hidden="true" style={{ backgroundColor: choice.tone }} />{choice.name[locale]}</span>
              </label>)}
            </div>
          </fieldset>
          <fieldset>
            <legend>{copy.chooseSize}</legend>
            <div className="option-list">
              {product.sizes.map((size, index) => <label className="variant-option size-option" key={size}>
                <input className="sr-only" ref={index === 0 ? firstSize : undefined} type="radio" name="product-size" required checked={selectedSize === size} aria-describedby={sizeError ? feedbackId : undefined} onChange={() => pickSize(size)} />
                <span>{size}</span>
              </label>)}
            </div>
          </fieldset>
          <div className="pdp-purchase">
            <Quantity value={quantity} onChange={setQuantity} />
            <button ref={purchase} className="button button-primary" type="submit">{copy.addToCart}</button>
          </div>
          <Link className="button button-outline pdp-try-on" href={`/${locale}${fittingPath}?product=${product.id}&color=${color.id}`} aria-describedby="pdp-try-on-note">{dictionary.heroSecondary} <span aria-hidden="true">↗</span></Link>
          <p id={feedbackId} className="field-error" role="status">{sizeError ? copy.choosePrompt : ""}</p>
        </form>
        <ul className="pdp-trust" aria-label={copy.demoTerms}>
          <li className="eyebrow">{copy.demoTerms}</li><li>{shipping}</li><li>{copy.returns}</li><li>{payment}</li>
        </ul>
        <p id="pdp-try-on-note" className="product-note">{fitting.previewNote}</p>
        <div className="pdp-accordions">
          <details><summary>{copy.fabricCare}</summary><FabricSpecs spec={spec} locale={locale} /></details>
          <details><summary>{copy.fitMeasurements}</summary><SizeGuide locale={locale} available={product.sizes} onSelect={pickSize} /></details>
          <details><summary>{copy.shippingReturns}</summary><p>{dictionary.returnsPolicy}</p></details>
        </div>
      </section>
      <div className="sticky-purchase" data-visible={sticky} inert={!sticky}>
        <div><Price amounts={product.price} /><p>{selectedSize ? `${copy.size}: ${selectedSize}` : copy.selectSize}</p></div>
        <button className="button button-primary" type="submit" form={formId}>{copy.addToCart}</button>
      </div>
    </div>
  );
}
