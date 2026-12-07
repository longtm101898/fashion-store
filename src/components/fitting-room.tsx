"use client";

import Image from "next/image";
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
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

function Portrait({ src, alt, thumbnail, onLoad, onError }: { src: string; alt: string; thumbnail?: boolean; onLoad?: () => void; onError?: () => void }) {
  return <Image src={src} alt={alt} width={720} height={1080} unoptimized={src.startsWith("blob:")}
    sizes={thumbnail ? "40px" : "(max-width: 740px) calc(100vw - 4rem), (max-width: 1400px) 40vw, 520px"}
    loading={onLoad ? "eager" : undefined} onLoad={onLoad} onError={onError} />;
}

function Comparison({ after, copy }: { after: string; copy: FittingCopy }) {
  const [position, setPosition] = useState(50);
  const [frames, setFrames] = useState({ before: false, after: false });
  const [failed, setFailed] = useState(false);
  const ready = frames.before && frames.after && !failed;
  const markLoaded = (frame: keyof typeof frames) => setFrames((loaded) => ({ ...loaded, [frame]: true }));
  return <div className="fitting-comparison">
    <p className="fitting-note fitting-frame-status" role="status" aria-live="polite" tabIndex={ready ? -1 : 0}>
      {failed ? copy.frameError : ready ? copy.frameReady : copy.frameLoading}
    </p>
    <div className="fitting-comparison-labels" aria-hidden="true">
      <span>{copy.before}</span><span>{copy.afterLabel}</span>
    </div>
    <div className="fitting-split" style={{ "--split": `${position}%` } as CSSProperties}>
      <div className="fitting-frames" hidden={!ready}>
        <div className="fitting-before"><Portrait src={sampleModel.before} alt={`${copy.before} · ${copy.modelPhoto}`} onLoad={() => markLoaded("before")} onError={() => setFailed(true)} /></div>
        <div className="fitting-after"><Portrait src={after} alt={copy.after} onLoad={() => markLoaded("after")} onError={() => setFailed(true)} /></div>
      </div>
      {ready && <>
        <input className="fitting-range" type="range" min={0} max={100} value={position}
          aria-label={copy.slider} aria-valuetext={`${copy.afterLabel}: ${100 - position}%`} aria-describedby="fitting-range-hint"
          onChange={(event) => setPosition(Number(event.currentTarget.value))} />
        <span className="fitting-divider" aria-hidden="true">
          <span className="fitting-handle"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 8-4 4 4 4m6-8 4 4-4 4" /></svg></span>
        </span>
      </>}
    </div>
    {ready && <p id="fitting-range-hint" className="fitting-note">{copy.resultHint}</p>}
  </div>;
}

function OutfitItem({ product, locale, fallback }: { product: Product; locale: Locale; fallback?: boolean }) {
  const [size, setSize] = useState<Size | "">("");
  const add = useCart((state) => state.add);
  const copy = getFittingCopy(locale);
  const commerce = getCommerceCopy(locale);
  const name = product.name[locale];
  const sizeHint = useId();
  return <li className="fitting-item">
    <div className="fitting-item-intro">
      <Image src={productImage(product.id)} width={54} height={72} alt="" />
      <div><h3>{name}</h3><Price amounts={product.price} /></div>
    </div>
    <div className="fitting-item-actions">
      <label className="fitting-field">{copy.selectSize}<span className="sr-only">: {name}</span>
        <select value={size} aria-describedby={!size ? sizeHint : undefined} onChange={(event) => setSize(event.currentTarget.value as Size | "")}>
          <option value="">{copy.none}</option>
          {product.sizes.map((option) => <option key={option}>{option}</option>)}
        </select>
      </label>
      <button type="button" className="button button-ink" disabled={!size} onClick={() => {
        if (size) add({ productId: product.id, size, color: productColors(product)[0].id });
      }}>{commerce.addToBag}<span className="sr-only">: {name}</span></button>
    </div>
    {!size && <p id={sizeHint} className="fitting-note">{copy.sizeNeeded}</p>}
    <SizeGuide locale={locale} available={product.sizes} onSelect={setSize} open={fallback || undefined} />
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
  const [category, setCategory] = useState<TryOnCategory>(initial?.tryOnCategory ?? "tops");
  const [run, setRun] = useState<Run>({ state: "idle" });
  const fileVersion = useRef(0);
  const photoUrl = useRef<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const resultHeading = useRef<HTMLParagraphElement>(null);
  const actionMessage = useRef<HTMLDivElement>(null);
  const runTrigger = useRef<HTMLButtonElement | null>(null);
  const sampleButton = useRef<HTMLButtonElement>(null);
  const consentInput = useRef<HTMLInputElement>(null);
  const chosen = tryOnCategories.map((group) => outfit[group]).filter((id) => id !== undefined).map(getProduct).filter((product) => product !== undefined);
  const pending = run.state === "pending";
  const reason = run.state === "error" ? run.reason : undefined;
  const needs = !photo && !checking ? copy.needPhoto : !chosen.length ? copy.needOutfit : "";
  const actionStatus = pending ? copy.waiting : reason ? copy[reason] : run.state === "done" ? copy.ready : needs;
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
    if (run.state !== "done" && run.state !== "error") return;
    if (runTrigger.current && document.activeElement === runTrigger.current) resultHeading.current?.focus();
    runTrigger.current = null;
  }, [run.state]);

  useLayoutEffect(() => {
    if (pending && actionMessage.current && actionMessage.current.getBoundingClientRect().bottom > window.innerHeight) {
      actionMessage.current.scrollIntoView({ block: "nearest", behavior: "instant" });
    }
  }, [pending]);

  function resetResult() {
    request.current?.abort();
    request.current = null;
    runTrigger.current = null;
    setRun((current) => current.state === "error" && current.reason === "rate" ? current : { state: "idle" });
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
    if (request.current) return;
    resetResult();
    setOutfit((current) => {
      const next = category === "one-pieces" && id ? {} : { ...current };
      if (id && category !== "one-pieces") delete next["one-pieces"];
      if (id) next[category] = id;
      else delete next[category];
      return next;
    });
  }

  async function start(trigger: HTMLButtonElement) {
    if (!consent || !photo || !chosen.length || checking || request.current || reason === "rate") return;
    const controller = new AbortController();
    request.current = controller;
    runTrigger.current = trigger;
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
      <p className="eyebrow accent">{copy.studio} <span className="fitting-badge">{copy.demo}</span></p>
      <h1>{copy.title}</h1>
      <p>{copy.intro}</p>
    </header>
    <div className="fitting-layout">
      <div className="fitting-inputs">
        <Step number="01" title={copy.photoStep}>
          <p id="fitting-privacy" className="fitting-note">{copy.privacy}</p>
          <label className="fitting-consent">
            <input ref={consentInput} type="checkbox" checked={consent} aria-describedby="fitting-privacy" onChange={(event) => {
              setConsent(event.currentTarget.checked);
              if (!event.currentTarget.checked) clearPhoto();
            }} />{copy.consent}
          </label>
          <div className="fitting-photo-actions">
            <button ref={sampleButton} type="button" className="button button-primary" disabled={!consent || pending} onClick={() => {
              clearPhoto();
              setPhoto({ reference: { sampleId: sampleModel.id }, src: sampleModel.before });
            }}>{copy.sample}</button>
            <label className="button button-outline fitting-upload" aria-disabled={!consent || pending}>
              <input type="file" accept={photoTypes.join(",")} aria-describedby="fitting-photo-tips" disabled={!consent || pending} onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (file) void chooseFile(file);
              }} /><span>{copy.upload}</span>
            </label>
            <button type="button" className="button button-outline" disabled={!consent || pending} aria-expanded={camera} onClick={() => {
              setCamera(!camera);
            }}>{copy.camera}</button>
          </div>
          <p id="fitting-photo-tips" className="fitting-note">{copy.photoTips}</p>
          {camera && <FittingCamera locale={locale} onPhoto={(blob) => void chooseFile(blob)} />}
          {checking && <p role="status">{copy.photoBusy}</p>}
          {photoMessage && <p role={photoMessage === "removed" ? "status" : "alert"} className={photoMessage === "removed" ? undefined : "field-error"}>{copy[photoMessage]}</p>}
          {photo && <div className="fitting-photo-token">
            <Portrait src={photo.src} alt={personal ? copy.localPhoto : copy.modelPhoto} thumbnail />
            <span>{personal ? copy.localPhoto : copy.modelPhoto}</span>
            <button type="button" className="button button-outline" onClick={() => {
              clearPhoto();
              setPhotoMessage("removed");
              (pending ? consentInput.current : sampleButton.current)?.focus();
            }}>{personal ? copy.remove : copy.removeSample}</button>
          </div>}
        </Step>
        <Step number="02" title={copy.outfitStep}>
          <p className="fitting-note">{copy.outfitHint}</p>
          <fieldset className="fitting-garments" disabled={pending}>
            <legend className="sr-only">{copy.garmentCategory}</legend>
            <div className="fitting-categories">
              {tryOnCategories.map((group) => <button type="button" className="button button-outline" aria-pressed={category === group} onClick={() => setCategory(group)} key={group}>{dictionary[group]}</button>)}
            </div>
            <ul className="fitting-cards" aria-label={dictionary[category]}>
              {catalog.filter((product) => product.tryOnCategory === category)
                .sort((a, b) => Number(b.id === initial?.id) - Number(a.id === initial?.id)).map((product) => <li key={product.id}>
                <button type="button" className="fitting-card" aria-pressed={outfit[category] === product.id} onClick={() => selectGarment(category, outfit[category] === product.id ? "" : product.id)}>
                  <Image src={productImage(product.id)} width={96} height={128} alt="" />
                  <span>{product.name[locale]}</span>
                </button>
              </li>)}
            </ul>
          </fieldset>
          <div className="fitting-outfit-summary">
            <p className="eyebrow">{copy.selectedOutfit}</p>
            {chosen.length > 0 ? <ul className="fitting-chosen">{chosen.map((product) => <li key={product.id}><Image src={productImage(product.id)} width={30} height={40} alt="" /><span>{product.name[locale]}</span></li>)}</ul>
              : <p className="fitting-note">{copy.noGarments}</p>}
          </div>
          <div className="fitting-action">
            <button type="button" className="button button-primary"
              disabled={!photo || !chosen.length || checking}
              aria-disabled={pending || reason === "rate" || undefined}
              aria-describedby="fitting-action-status"
              onClick={(event) => void start(event.currentTarget)}>{reason && reason !== "rate" ? copy.retry : copy.start}</button>
            <div ref={actionMessage} id="fitting-action-status" role="status" className={pending ? "fitting-progress" : "fitting-note"}>{actionStatus}</div>
            {pending && <p className="fitting-note">{copy.locked}</p>}
            {(run.state === "done" || reason) && <a className="editorial-link fitting-result-link" href="#fitting-step-03">{reason ? copy.viewFallback : copy.viewResult}</a>}
          </div>
        </Step>
      </div>
      <Step number="03" title={copy.resultStep}>
        {run.state === "error" && <>
          <p ref={resultHeading} tabIndex={-1} className="field-error fitting-result-status">{copy[run.reason]}</p>
          <h3 className="fitting-fallback-title">{copy.fallback}</h3>
          <p className="fitting-note">{copy.fallbackHint}</p>
        </>}
        {run.state === "done" && photo ? <>
          <p ref={resultHeading} tabIndex={-1} className="fitting-result-status">{copy.ready}</p>
          <p className="fitting-note fitting-sample-note">{copy.sampleNote}</p>
          <Comparison after={run.imageUrl} copy={copy} />
          <a className="button button-outline" href={run.imageUrl} download="ltm-sample-result.webp">{copy.download}</a>
        </> : <figure className="fitting-preview">
          <Portrait src={reason ? sampleModel.after : sampleModel.before} alt={reason ? copy.after : copy.modelPhoto} />
          <figcaption><span className="eyebrow">{reason ? copy.afterLabel : copy.modelPhoto}</span>
            {!reason && !pending && <p className="fitting-note">{copy.idle}</p>}
          </figcaption>
        </figure>}
        {(run.state === "done" || run.state === "error") && <ul className="fitting-items">
          {chosen.map((product) => <OutfitItem key={product.id} product={product} locale={locale} fallback={run.state === "error"} />)}
        </ul>}
      </Step>
    </div>
  </main>;
}
