"use client";

import Image from "next/image";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useCart } from "@/lib/cart";
import { catalog, getProduct, productColors, productImage, tryOnCategories, type Product, type Size, type TryOnCategory } from "@/lib/catalog";
import { getCommerceCopy } from "@/lib/commerce-copy";
import { getDictionary } from "@/lib/dictionary";
import { getFittingCopy } from "@/lib/fitting-copy";
import { selectPiece, type GarmentChoice, type Outfit } from "@/lib/fitting-overlay";
import { preparePreview, type Preview } from "@/lib/fitting-overlay-client";
import type { Locale } from "@/lib/store";
import { sampleModelPhoto } from "@/lib/try-on";
import { Price } from "./currency";
import { Comparison } from "./fitting-comparison";
import { SizeGuide } from "./product-details";

type Run = { state: "idle" | "pending" | "error" } | { state: "done"; preview: Preview };

function Step({ number, title, children }: { number: string; title: string; children: ReactNode }) {
  return <section className="fitting-step" aria-labelledby={`fitting-step-${number}`}>
    <header className="fitting-step-head"><span className="eyebrow accent" aria-hidden="true">{number} /</span><h2 id={`fitting-step-${number}`}>{title}</h2></header>
    {children}
  </section>;
}

function OutfitItem({ product, locale, alternate, fallback }: { product: Product; locale: Locale; alternate: boolean; fallback?: boolean }) {
  const [size, setSize] = useState<Size | "">("");
  const add = useCart((state) => state.add);
  const copy = getFittingCopy(locale);
  const commerce = getCommerceCopy(locale);
  const name = product.name[locale];
  const color = productColors(product)[Number(alternate)];
  const sizeHint = useId();
  return <li className="fitting-item">
    <div className="fitting-item-intro">
      <Image src={productImage(product.id, alternate)} width={54} height={72} alt="" />
      <div><h3>{name}</h3><p className="fitting-note">{color.name[locale]}</p><Price amounts={product.price} /></div>
    </div>
    <div className="fitting-item-actions">
      <label className="fitting-field">{copy.selectSize}<span className="sr-only">: {name}</span>
        <select value={size} aria-describedby={!size ? sizeHint : undefined} onChange={(event) => setSize(event.currentTarget.value as Size | "")}>
          <option value="">{copy.none}</option>
          {product.sizes.map((option) => <option key={option}>{option}</option>)}
        </select>
      </label>
      <button type="button" className="button button-ink" disabled={!size} onClick={() => {
        if (size) add({ productId: product.id, size, color: color.id });
      }}>{commerce.addToBag}<span className="sr-only">: {name}</span></button>
    </div>
    {!size && <p id={sizeHint} className="fitting-note">{copy.sizeNeeded}</p>}
    <SizeGuide locale={locale} available={product.sizes} onSelect={setSize} open={fallback || undefined} />
  </li>;
}

export function FittingRoom({ locale, initial, initialAlternate }: { locale: Locale; initial?: Product; initialAlternate: boolean }) {
  const copy = getFittingCopy(locale);
  const dictionary = getDictionary(locale);
  const [outfit, setOutfit] = useState<Outfit>(initial ? { [initial.tryOnCategory]: { id: initial.id, alternate: initialAlternate } } : {});
  const [category, setCategory] = useState<TryOnCategory>(initial?.tryOnCategory ?? "tops");
  const [run, setRun] = useState<Run>({ state: "idle" });
  const request = useRef<AbortController | null>(null);
  const resultHeading = useRef<HTMLParagraphElement>(null);
  const actionMessage = useRef<HTMLDivElement>(null);
  const runTrigger = useRef<HTMLButtonElement | null>(null);
  const chosen = tryOnCategories.flatMap((group) => {
    const piece = outfit[group];
    const product = piece && getProduct(piece.id);
    return piece && product ? [{ product, alternate: piece.alternate }] : [];
  });
  const currentPiece = outfit[category];
  const currentProduct = currentPiece && getProduct(currentPiece.id);
  const pending = run.state === "pending";
  const failed = run.state === "error";
  const needs = !chosen.length ? copy.needOutfit : "";
  const actionStatus = pending ? copy.waiting : failed ? copy.frameError : run.state === "done" ? copy.frameReady : needs;
  useEffect(() => () => request.current?.abort(), []);

  useEffect(() => {
    if (run.state !== "done" && run.state !== "error") return;
    if (runTrigger.current && document.activeElement === runTrigger.current) resultHeading.current?.focus();
    runTrigger.current = null;
  }, [run.state]);

  useLayoutEffect(() => {
    if (pending && actionMessage.current && actionMessage.current.getBoundingClientRect().bottom > window.innerHeight) {
      actionMessage.current.scrollIntoView({ block: "nearest", behavior: "instant" });
    }
  }, [pending]);

  function selectGarment(category: TryOnCategory, piece?: GarmentChoice) {
    if (request.current) return;
    setRun({ state: "idle" });
    setOutfit((current) => selectPiece(current, category, piece));
  }

  async function start(trigger: HTMLButtonElement) {
    if (!chosen.length || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    runTrigger.current = trigger;
    setRun({ state: "pending" });
    try {
      const preview = await preparePreview(outfit, controller.signal);
      if (controller.signal.aborted) return;
      setRun({ state: "done", preview });
    } catch {
      if (!controller.signal.aborted) {
        controller.abort();
        setRun({ state: "error" });
      }
    } finally {
      if (request.current === controller) request.current = null;
    }
  }

  return <main id="content" tabIndex={-1} className="section-shell fitting-room">
    <header className="fitting-heading">
      <p className="eyebrow accent">{copy.studio} <span className="fitting-badge">{copy.demo}</span></p>
      <h1>{copy.title}</h1>
      <p>{copy.intro}</p>
    </header>
    <div className="fitting-layout">
      <Step number="01" title={copy.outfitStep}>
        <p className="fitting-note">{copy.outfitHint}</p>
        <fieldset className="fitting-garments" disabled={pending}>
          <legend className="sr-only">{copy.garmentCategory}</legend>
          <div className="fitting-categories">
            {tryOnCategories.map((group) => <button type="button" className="button button-outline" aria-pressed={category === group} onClick={() => setCategory(group)} key={group}>{dictionary[group]}</button>)}
          </div>
          <ul className="fitting-cards" aria-label={dictionary[category]}>
            {catalog.filter((product) => product.tryOnCategory === category)
              .sort((a, b) => Number(b.id === initial?.id) - Number(a.id === initial?.id)).map((product) => <li key={product.id}>
              <button type="button" className="fitting-card" aria-pressed={currentPiece?.id === product.id}
                onClick={() => selectGarment(category, currentPiece?.id === product.id ? undefined : { id: product.id, alternate: false })}>
                <Image src={productImage(product.id, currentPiece?.id === product.id && currentPiece.alternate)} width={96} height={128} alt="" />
                <span>{product.name[locale]}</span>
              </button>
            </li>)}
          </ul>
          {currentPiece && currentProduct && <label className="fitting-field fitting-color">{copy.color}
            <select value={Number(currentPiece.alternate)}
              onChange={(event) => selectGarment(category, { ...currentPiece, alternate: event.currentTarget.value === "1" })}>
              {productColors(currentProduct).map((color, index) => <option key={color.id} value={index}>{color.name[locale]}</option>)}
            </select>
          </label>}
        </fieldset>
        <div className="fitting-outfit-summary">
          <p className="eyebrow">{copy.selectedOutfit}</p>
          {chosen.length > 0 ? <ul className="fitting-chosen">{chosen.map(({ product, alternate }) => <li key={product.id}><Image src={productImage(product.id, alternate)} width={30} height={40} alt="" /><span>{product.name[locale]} · {productColors(product)[Number(alternate)].name[locale]}</span></li>)}</ul>
            : <p className="fitting-note">{copy.noGarments}</p>}
        </div>
        <div className="fitting-action">
          <button type="button" className="button button-primary"
            disabled={!chosen.length}
            aria-disabled={pending || undefined}
            aria-describedby="fitting-action-status"
            onClick={(event) => void start(event.currentTarget)}>{failed ? copy.retry : copy.start}</button>
          <div ref={actionMessage} id="fitting-action-status" role="status" className={pending ? "fitting-progress" : "fitting-note"}>{actionStatus}</div>
          {pending && <p className="fitting-note">{copy.locked}</p>}
          {(run.state === "done" || failed) && <a className="editorial-link fitting-result-link" href="#fitting-step-02">{failed ? copy.viewFallback : copy.viewResult}</a>}
        </div>
      </Step>
      <Step number="02" title={copy.resultStep}>
        {run.state !== "idle" ? <>
          <p ref={resultHeading} tabIndex={-1} className="fitting-note fitting-result-status">{copy.previewNote}</p>
          <Comparison preview={run.state === "done" ? run.preview : undefined} failed={failed} copy={copy} locale={locale} />
          {failed && <h3 className="fitting-fallback-title">{copy.fallback}</h3>}
        </> : <figure className="fitting-preview">
          <Image src={sampleModelPhoto} alt={copy.modelPhoto} width={720} height={1080}
            sizes="(max-width: 740px) calc(100vw - 4rem), (max-width: 1400px) 40vw, 520px" />
          <figcaption><span className="eyebrow">{copy.modelPhoto}</span>
            <p className="fitting-note">{copy.idle}</p>
          </figcaption>
        </figure>}
        {(run.state === "done" || run.state === "error") && <ul className="fitting-items">
          {chosen.map(({ product, alternate }) => <OutfitItem key={product.id} product={product} locale={locale} alternate={alternate} fallback={failed} />)}
        </ul>}
      </Step>
    </div>
  </main>;
}
