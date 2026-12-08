"use client";

import Image from "next/image";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useCart } from "@/lib/cart";
import { catalog, getProduct, productAlt, productColors, productImage, tryOnCategories, type Product, type Size, type TryOnCategory } from "@/lib/catalog";
import { getCommerceCopy } from "@/lib/commerce-copy";
import { getDictionary } from "@/lib/dictionary";
import { getFittingCopy } from "@/lib/fitting-copy";
import { initialLooks, lookSlots, selectLookPiece, swapLooks, type LookPlacements, type LookSlot } from "@/lib/fitting-looks";
import type { GarmentChoice, Outfit } from "@/lib/fitting-overlay";
import { preparePreview, type Preview } from "@/lib/fitting-overlay-client";
import type { Locale } from "@/lib/store";
import { sampleModelPhoto } from "@/lib/try-on";
import { Price } from "./currency";
import { Comparison } from "./fitting-comparison";
import { SizeGuide } from "./product-details";

type Run = { state: "idle" | "pending" | "error" } | { state: "done"; previews: Partial<Record<LookSlot, Preview>> };

function chosenItems(outfit: Outfit) {
  return tryOnCategories.flatMap((group) => {
    const piece = outfit[group];
    const product = piece && getProduct(piece.id);
    return piece && product ? [{ product, alternate: piece.alternate }] : [];
  });
}

function Step({ number, title, children }: { number: string; title: string; children: ReactNode }) {
  return <section className="fitting-step" aria-labelledby={`fitting-step-${number}`}>
    <header className="fitting-step-head"><span className="eyebrow accent" aria-hidden="true">{number} /</span><h2 id={`fitting-step-${number}`}>{title}</h2></header>
    {children}
  </section>;
}

function OutfitItem({ product, locale, alternate, fallback, size, setSize }: {
  product: Product; locale: Locale; alternate: boolean; fallback?: boolean; size: Size | ""; setSize: (size: Size | "") => void;
}) {
  const add = useCart((state) => state.add);
  const copy = getFittingCopy(locale);
  const commerce = getCommerceCopy(locale);
  const name = product.name[locale];
  const color = productColors(product)[Number(alternate)];
  const sizeHint = useId();
  return <li className="fitting-item">
    <div className="fitting-item-intro">
      <Image src={productImage(product.id, alternate)} width={54} height={72} alt={productAlt(product, locale, alternate)} />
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
  const [looks, setLooks] = useState(() => initialLooks(initial?.tryOnCategory, initial && { id: initial.id, alternate: initialAlternate }));
  const [active, setActive] = useState<LookSlot>("A");
  const [run, setRun] = useState<Run>({ state: "idle" });
  const request = useRef<AbortController | null>(null);
  const resultHeading = useRef<HTMLParagraphElement>(null);
  const actionMessage = useRef<HTMLDivElement>(null);
  const runTrigger = useRef<HTMLButtonElement | null>(null);
  const { outfit, category } = looks[active];
  const items = { A: chosenItems(looks.A.outfit), B: chosenItems(looks.B.outfit) };
  const chosen = items[active];
  const hasLooks = !!(items.A.length || items.B.length);
  const currentPiece = outfit[category];
  const currentProduct = currentPiece && getProduct(currentPiece.id);
  const pending = run.state === "pending";
  const failed = run.state === "error";
  const needs = !hasLooks ? copy.needOutfit : "";
  const actionStatus = pending ? copy.waiting : failed ? copy.frameError : run.state === "done" ? copy.frameReady : needs;
  const comparisons = run.state === "done" ? {
    A: run.previews[looks.A.id] && { id: looks.A.id, placements: looks.A.placements, slot: "A" as const, preview: run.previews[looks.A.id]! },
    B: run.previews[looks.B.id] && { id: looks.B.id, placements: looks.B.placements, slot: "B" as const, preview: run.previews[looks.B.id]! },
  } : {};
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
    setLooks((current) => selectLookPiece(current, active, category, piece));
  }

  function setLookPlacements(slot: LookSlot, placements: LookPlacements) {
    setLooks((current) => ({ ...current, [slot]: { ...current[slot], placements } }));
  }

  function setLookSize(slot: LookSlot, category: TryOnCategory, size: Size | "") {
    setLooks((current) => ({ ...current, [slot]: { ...current[slot], sizes: { ...current[slot].sizes, [category]: size } } }));
  }

  async function start(trigger: HTMLButtonElement) {
    if (!hasLooks || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    runTrigger.current = trigger;
    setRun({ state: "pending" });
    try {
      const previews: Partial<Record<LookSlot, Preview>> = {};
      for (const slot of lookSlots) {
        if (!items[slot].length) continue;
        const { id, outfit } = looks[slot];
        previews[id] = await preparePreview(outfit, controller.signal);
        if (controller.signal.aborted) return;
      }
      setRun({ state: "done", previews });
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
        <div className="fitting-look-switch" role="group" aria-label={copy.selectLook}>
          {lookSlots.map((slot) => <button key={slot} type="button" className="button button-outline"
            aria-pressed={active === slot} aria-controls="fitting-garment-picker" disabled={pending}
            onClick={() => setActive(slot)}>{copy.looks[slot]}</button>)}
          <button type="button" className="button button-outline" disabled={pending || !items.A.length || !items.B.length}
            onClick={() => {
              setLooks(swapLooks);
              setActive((slot) => slot === "A" ? "B" : "A");
            }}>{copy.swap}</button>
        </div>
        <p className="fitting-note">{copy.outfitHint}</p>
        <fieldset id="fitting-garment-picker" className="fitting-garments" disabled={pending}>
          <legend className="sr-only">{copy.garmentCategory}</legend>
          <div className="fitting-categories">
            {tryOnCategories.map((group) => <button type="button" className="button button-outline" aria-pressed={category === group}
              onClick={() => setLooks((current) => ({ ...current, [active]: { ...current[active], category: group } }))} key={group}>{dictionary[group]}</button>)}
          </div>
          <ul className="fitting-cards" aria-label={dictionary[category]}>
            {catalog.filter((product) => product.tryOnCategory === category)
              .sort((a, b) => Number(b.id === initial?.id) - Number(a.id === initial?.id)).map((product) => <li key={product.id}>
              <button type="button" className="fitting-card" aria-label={product.name[locale]} aria-pressed={currentPiece?.id === product.id}
                onClick={() => selectGarment(category, currentPiece?.id === product.id ? undefined : { id: product.id, alternate: false })}>
                <Image src={productImage(product.id, currentPiece?.id === product.id && currentPiece.alternate)} width={96} height={128} alt={productAlt(product, locale, currentPiece?.id === product.id && currentPiece.alternate)} />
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
          <p className="eyebrow">{copy.looks[active]} · {copy.selectedOutfit}</p>
          {chosen.length > 0 ? <ul className="fitting-chosen">{chosen.map(({ product, alternate }) => <li key={product.id}><Image src={productImage(product.id, alternate)} width={30} height={40} alt={productAlt(product, locale, alternate)} /><span>{product.name[locale]} · {productColors(product)[Number(alternate)].name[locale]}</span></li>)}</ul>
            : <p className="fitting-note">{copy.noGarments}</p>}
        </div>
        <div className="fitting-action">
          <button type="button" className="button button-primary"
            disabled={!hasLooks}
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
          <Comparison looks={comparisons} active={active} onActiveChange={setActive} onPlacementChange={setLookPlacements}
            failed={failed} copy={copy} locale={locale} />
          {failed && <h3 className="fitting-fallback-title">{copy.fallback}</h3>}
        </> : <figure className="fitting-preview">
          <Image src={sampleModelPhoto} alt={copy.modelPhoto} width={720} height={1080}
            sizes="(max-width: 740px) calc(100vw - 4rem), (max-width: 1400px) 40vw, 520px" />
          <figcaption><span className="eyebrow">{copy.modelPhoto}</span>
            <p className="fitting-note">{copy.idle}</p>
          </figcaption>
        </figure>}
        {(run.state === "done" || run.state === "error") && lookSlots.map((slot) => items[slot].length > 0 &&
          <div key={looks[slot].id} className="fitting-items" role="group" aria-label={copy.looks[slot]}>
            <h3 className="eyebrow">{copy.looks[slot]}</h3>
            <ul className="fitting-look-items">
              {items[slot].map(({ product, alternate }) => <OutfitItem key={product.id} product={product} locale={locale}
                alternate={alternate} fallback={failed} size={looks[slot].sizes[product.tryOnCategory] ?? ""}
                setSize={(size) => setLookSize(slot, product.tryOnCategory, size)} />)}
            </ul>
          </div>)}
      </Step>
    </div>
  </main>;
}
