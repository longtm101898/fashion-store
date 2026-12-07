"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useCart } from "@/lib/cart";
import { catalog, getProduct, productColors, productImage, tryOnCategories, type Product, type Size, type TryOnCategory } from "@/lib/catalog";
import { getCommerceCopy } from "@/lib/commerce-copy";
import { getDictionary } from "@/lib/dictionary";
import { getFittingCopy } from "@/lib/fitting-copy";
import type { Locale } from "@/lib/store";
import { photoTypes, sampleModel, type PhotoReference } from "@/lib/try-on";
import { hashPhoto, runTryOn, validatePhoto } from "@/lib/try-on-client";
import { Price } from "./currency";
import { FittingCamera } from "./fitting-camera";
import { SizeGuide } from "./product-details";

type Photo = { reference: PhotoReference; src: string };
type Run = { state: "idle" | "pending" } | { state: "error"; reason: "failed" | "timeout" | "rate" } | { state: "done"; imageUrl: string };
type FittingCopy = ReturnType<typeof getFittingCopy>;
type Outfit = Partial<Record<TryOnCategory, string>>;

function Step({ number, title, children }: { number: string; title: string; children: ReactNode }) {
  return <section className="fitting-step" aria-labelledby={`fitting-step-${number}`}>
    <header className="fitting-step-head"><span className="eyebrow accent" aria-hidden="true">{number} /</span><h2 id={`fitting-step-${number}`}>{title}</h2></header>
    {children}
  </section>;
}

function Portrait({ src, alt, thumbnail }: { src: string; alt: string; thumbnail?: boolean }) {
  return <Image src={src} alt={alt} width={720} height={1080} unoptimized={src.startsWith("blob:")}
    sizes={thumbnail ? "40px" : "(max-width: 740px) calc(100vw - 4rem), (max-width: 1400px) 40vw, 520px"} />;
}

function Comparison({ before, beforeAlt, after, copy }: { before: string; beforeAlt: string; after: string; copy: FittingCopy }) {
  const [reveal, setReveal] = useState(50);
  return <div className="fitting-comparison">
    <div className="fitting-split" style={{ "--reveal": `${reveal}%` } as CSSProperties}>
      <Portrait src={before} alt={beforeAlt} />
      <div className="fitting-after"><Portrait src={after} alt={copy.after} /></div>
      <span className="fitting-divider" aria-hidden="true" />
      <span className="fitting-before-tag" aria-hidden="true">{copy.before}</span>
      <span className="fitting-after-tag" aria-hidden="true">{copy.afterLabel}</span>
    </div>
    <label className="fitting-range">{copy.slider}
      <input type="range" min={0} max={100} value={reveal} onChange={(event) => setReveal(Number(event.currentTarget.value))} aria-describedby="fitting-range-hint" />
    </label>
    <p id="fitting-range-hint" className="fitting-note">{copy.resultHint}</p>
  </div>;
}

function OutfitItem({ product, locale, fallback }: { product: Product; locale: Locale; fallback?: boolean }) {
  const [size, setSize] = useState<Size | "">("");
  const add = useCart((state) => state.add);
  const copy = getFittingCopy(locale);
  const commerce = getCommerceCopy(locale);
  const name = product.name[locale];
  return <li className="fitting-item">
    <div className="fitting-item-intro">
      <Image src={productImage(product.id)} width={54} height={72} alt="" />
      <div><h3>{name}</h3><Price amounts={product.price} /></div>
    </div>
    <SizeGuide locale={locale} available={product.sizes} onSelect={setSize} open={fallback || undefined} />
    <div className="fitting-item-actions">
      <label className="fitting-field">{copy.selectSize}<span className="sr-only">: {name}</span>
        <select value={size} onChange={(event) => setSize(event.currentTarget.value as Size | "")}>
          <option value="">{copy.none}</option>
          {product.sizes.map((option) => <option key={option}>{option}</option>)}
        </select>
      </label>
      <button type="button" className="button button-ink" disabled={!size} onClick={() => {
        if (size) add({ productId: product.id, size, color: productColors(product)[0].id });
      }}>{commerce.addToBag}<span className="sr-only">: {name}</span></button>
    </div>
  </li>;
}

export function FittingRoom({ locale, initial }: { locale: Locale; initial?: Product }) {
  const copy = getFittingCopy(locale);
  const dictionary = getDictionary(locale);
  const [consent, setConsent] = useState(false);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [camera, setCamera] = useState(false);
  const [checking, setChecking] = useState(false);
  const [photoMessage, setPhotoMessage] = useState<"fileType" | "fileSize" | "hashError" | "removed" | null>(null);
  const [outfit, setOutfit] = useState<Outfit>(initial ? { [initial.tryOnCategory]: initial.id } : {});
  const [run, setRun] = useState<Run>({ state: "idle" });
  const fileVersion = useRef(0);
  const photoUrl = useRef<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const resultHeading = useRef<HTMLParagraphElement>(null);
  const sampleButton = useRef<HTMLButtonElement>(null);
  const chosen = Object.values(outfit).map((id) => getProduct(id)).filter((product) => product !== undefined);
  const pending = run.state === "pending";
  const personal = photo && "hash" in photo.reference ? photo.src : null;

  useEffect(() => () => {
    request.current?.abort();
    fileVersion.current++;
    if (photoUrl.current) URL.revokeObjectURL(photoUrl.current);
  }, []);

  useEffect(() => {
    if (!personal) return;
    const expiry = window.setTimeout(() => {
      request.current?.abort();
      URL.revokeObjectURL(personal);
      photoUrl.current = null;
      setPhoto(null);
      setRun({ state: "idle" });
      setPhotoMessage("removed");
    }, 86_400_000);
    return () => window.clearTimeout(expiry);
  }, [personal]);

  useEffect(() => {
    if (run.state === "done" || run.state === "error") resultHeading.current?.focus();
  }, [run.state]);

  function resetResult() {
    request.current?.abort();
    request.current = null;
    setRun({ state: "idle" });
  }

  function clearPhoto() {
    fileVersion.current++;
    if (photoUrl.current) URL.revokeObjectURL(photoUrl.current);
    photoUrl.current = null;
    resetResult();
    setPhoto(null);
    setCamera(false);
    setChecking(false);
    setPhotoMessage(null);
  }

  async function chooseFile(file: Blob) {
    if (request.current) return;
    const version = ++fileVersion.current;
    setCamera(false);
    setPhotoMessage(null);
    setChecking(true);
    try {
      const failure = await validatePhoto(file);
      if (version !== fileVersion.current) return;
      if (failure) { setPhotoMessage(failure); return; }
      const hash = await hashPhoto(file);
      if (version === fileVersion.current) {
        const src = URL.createObjectURL(file);
        if (photoUrl.current) URL.revokeObjectURL(photoUrl.current);
        photoUrl.current = src;
        resetResult();
        setPhoto({ reference: { hash }, src });
      }
    } catch {
      if (version === fileVersion.current) setPhotoMessage("hashError");
    } finally {
      if (version === fileVersion.current) setChecking(false);
    }
  }

  function selectGarment(category: TryOnCategory, id: string) {
    resetResult();
    setOutfit((current) => {
      const next = category === "one-pieces" && id ? {} : { ...current };
      if (id && category !== "one-pieces") delete next["one-pieces"];
      if (id) next[category] = id;
      else delete next[category];
      return next;
    });
  }

  async function start() {
    if (!consent || !photo || !chosen.length || checking || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setCamera(false);
    setRun({ state: "pending" });
    try {
      const result = await runTryOn({ photo: photo.reference, garmentIds: chosen.map(({ id }) => id) }, controller.signal);
      if (controller.signal.aborted) return;
      setRun(result.error ? { state: "error", reason: result.error } : { state: "done", imageUrl: result.imageUrl });
    } catch {
      if (!controller.signal.aborted) setRun({ state: "error", reason: "failed" });
    } finally {
      if (request.current === controller) request.current = null;
    }
  }

  return <main id="content" tabIndex={-1} className="section-shell fitting-room">
    <header className="fitting-heading">
      <p className="eyebrow accent">{copy.studio}</p>
      <h1>{copy.title}</h1>
      <p>{copy.intro}</p>
      <span className="eyebrow fitting-badge">{copy.demo}</span>
    </header>
    <div className="fitting-layout">
      <div className="fitting-inputs">
        <Step number="01" title={copy.photoStep}>
          <p id="fitting-privacy" className="fitting-note">{copy.privacy}</p>
          <label className="fitting-consent">
            <input type="checkbox" checked={consent} aria-describedby="fitting-privacy" onChange={(event) => {
              setConsent(event.currentTarget.checked);
              if (!event.currentTarget.checked) clearPhoto();
            }} />{copy.consent}
          </label>
          <p className="fitting-note">{copy.photoTips}</p>
          <div className="fitting-photo-actions">
            <button ref={sampleButton} type="button" className="button button-outline" disabled={!consent || pending} onClick={() => {
              clearPhoto();
              setPhoto({ reference: { sampleId: sampleModel.id }, src: sampleModel.before });
            }}>{copy.sample}</button>
            <label className="button button-outline fitting-upload" aria-disabled={!consent || pending}>
              <input type="file" accept={photoTypes.join(",")} disabled={!consent || pending} onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (file) void chooseFile(file);
              }} /><span>{copy.upload}</span>
            </label>
            <button type="button" className="button button-outline" disabled={!consent || pending} aria-expanded={camera} onClick={() => {
              setCamera(!camera);
            }}>{copy.camera}</button>
          </div>
          {camera && <FittingCamera locale={locale} onPhoto={(blob) => void chooseFile(blob)} />}
          {checking && <p role="status">{copy.photoBusy}</p>}
          {photoMessage && <p role={photoMessage === "removed" ? "status" : "alert"} className={photoMessage === "removed" ? undefined : "field-error"}>{copy[photoMessage]}</p>}
          {photo && <div className="fitting-photo-token">
            <Portrait src={photo.src} alt={personal ? copy.localPhoto : copy.modelPhoto} thumbnail />
            <span>{personal ? copy.localPhoto : copy.modelPhoto}</span>
            <button type="button" className="button button-outline" onClick={() => {
              clearPhoto();
              setPhotoMessage("removed");
              sampleButton.current?.focus();
            }}>{copy.remove}</button>
          </div>}
        </Step>
        <Step number="02" title={copy.outfitStep}>
          <p className="fitting-note">{copy.outfitHint}</p>
          <div className="fitting-selects">{tryOnCategories.map((category) => <label className="fitting-field" key={category}>{dictionary[category]}
            <select value={outfit[category] ?? ""} onChange={(event) => selectGarment(category, event.currentTarget.value)}>
              <option value="">{copy.none}</option>
              {catalog.filter((product) => product.tryOnCategory === category).map((product) => <option key={product.id} value={product.id}>{product.name[locale]}</option>)}
            </select>
          </label>)}</div>
          {chosen.length > 0 && <ul className="fitting-chosen">{chosen.map((product) => <li key={product.id}><Image src={productImage(product.id)} width={45} height={60} alt="" /><span>{product.name[locale]}</span></li>)}</ul>}
          <button type="button" className="button button-primary" disabled={!consent || !photo || !chosen.length || checking || pending} onClick={() => void start()}>{copy.start}</button>
        </Step>
      </div>
      <Step number="03" title={copy.resultStep}>
        {pending && <p role="status" className="fitting-progress">{copy.waiting}</p>}
        {run.state === "error" && <>
          <p ref={resultHeading} tabIndex={-1} className="field-error fitting-result-status">{copy[run.reason]}</p>
          <h3 className="fitting-fallback-title">{copy.fallback}</h3>
          <p className="fitting-note">{copy.fallbackHint}</p>
        </>}
        {run.state === "done" && photo ? <>
          <p ref={resultHeading} tabIndex={-1} className="fitting-result-status">{copy.ready}</p>
          <Comparison before={photo.src} beforeAlt={personal ? copy.localPhoto : copy.modelPhoto} after={run.imageUrl} copy={copy} />
          <a className="button button-outline" href={run.imageUrl} download="ltm-sample-result.webp">{copy.download}</a>
        </> : <figure className="fitting-preview">
          <Portrait src={run.state === "error" ? sampleModel.after : photo?.src ?? sampleModel.before} alt={run.state === "error" ? copy.after : personal ? copy.localPhoto : copy.modelPhoto} />
          <figcaption className="eyebrow">{run.state === "error" ? copy.afterLabel : personal ? copy.localPhoto : copy.modelPhoto}</figcaption>
        </figure>}
        {(run.state === "done" || run.state === "error") && <ul className="fitting-items">
          {chosen.map((product) => <OutfitItem key={product.id} product={product} locale={locale} fallback={run.state === "error"} />)}
        </ul>}
      </Step>
    </div>
  </main>;
}
