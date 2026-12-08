"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { getProduct, type TryOnCategory } from "@/lib/catalog";
import type { getFittingCopy } from "@/lib/fitting-copy";
import { constrainPlacement, defaultPlacement, frame, scaleRange, type Placement } from "@/lib/fitting-overlay";
import { paintPreview, type Preview } from "@/lib/fitting-overlay-client";
import type { Locale } from "@/lib/store";

type Copy = ReturnType<typeof getFittingCopy>;
const defaults = () => ({ tops: defaultPlacement("tops"), bottoms: defaultPlacement("bottoms"), "one-pieces": defaultPlacement("one-pieces") });

export function Comparison({ preview, failed, copy, locale, originalAlt }: {
  preview?: Preview; failed: boolean; copy: Copy; locale: Locale; originalAlt: string;
}) {
  const before = useRef<HTMLCanvasElement>(null);
  const after = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; start: Placement } | null>(null);
  const [position, setPosition] = useState(50);
  const [editing, setEditing] = useState(false);
  const [active, setActive] = useState<TryOnCategory>();
  const [placements, setPlacements] = useState(defaults);
  const category = active ?? preview?.layers.at(-1)?.category;
  const placement = category ? placements[category] : undefined;
  const ready = !!preview && !failed;
  const ai = !!preview?.aiSample;
  const afterLabel = ai ? copy.aiAfterLabel : copy.afterLabel;
  const fitted = preview?.fitted?.poses;
  const poseNote = !fitted ? copy.poseFallback
    : preview.layers.every(({ category }) => fitted[category]) ? copy.poseFitted : copy.posePartial;

  useLayoutEffect(() => {
    if (preview && before.current) before.current.getContext("2d")!.drawImage(preview.original, 0, 0);
  }, [preview]);
  useLayoutEffect(() => {
    if (preview && after.current) paintPreview(after.current, preview, placements);
  }, [preview, placements]);

  function update(next: Placement) {
    if (category) setPlacements((current) => ({ ...current, [category]: constrainPlacement(next) }));
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const moving = drag.current;
    if (!moving || moving.id !== event.pointerId) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    update({ ...moving.start, x: moving.start.x + (event.clientX - moving.x) / bounds.width * 100,
      y: moving.start.y + (event.clientY - moving.y) / bounds.height * 100 });
  }

  return <div className="fitting-comparison">
    <p className="fitting-note fitting-frame-status" role="status" aria-live="polite" tabIndex={ready ? -1 : 0}>
      {failed ? copy.frameError : ready ? `${copy.frameReady} ${ai ? copy.aiNote : poseNote}` : copy.frameLoading}
    </p>
    <div className="fitting-comparison-labels" aria-hidden="true">
      <span>{editing ? "" : copy.before}</span><span>{afterLabel}</span>
    </div>
    <div className="fitting-split" style={{ "--split": `${editing ? 0 : position}%` } as CSSProperties}>
      {ready && <div className="fitting-frames">
        <canvas className="fitting-before" ref={before} {...frame} role="img" aria-label={`${copy.before} · ${originalAlt}`} hidden={editing} />
        <canvas className="fitting-after" ref={after} {...frame} role="img" aria-label={afterLabel} />
      </div>}
      {ready && (editing ? <div className="fitting-placement-drag" aria-hidden="true"
        onPointerDown={(event) => {
          if (!placement || !event.isPrimary || event.button !== 0) return;
          drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, start: placement };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={move}
        onLostPointerCapture={() => { drag.current = null; }} /> : <>
        <input className="fitting-range" type="range" min={0} max={100} value={position}
          aria-label={copy.slider} aria-valuetext={`${afterLabel}: ${100 - position}%`} aria-describedby="fitting-range-hint"
          onChange={(event) => setPosition(Number(event.currentTarget.value))} />
        <span className="fitting-divider" aria-hidden="true">
          <span className="fitting-handle"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 8-4 4 4 4m6-8 4 4-4 4" /></svg></span>
        </span>
      </>)}
    </div>
    {ready && <>
      <p id="fitting-range-hint" className="fitting-note">{editing ? copy.dragPiece : copy.resultHint}</p>
      <div className="fitting-result-actions">
        <button type="button" className="button button-outline" onClick={() => {
          if (!after.current) return;
          const link = document.createElement("a");
          link.download = "ltm-outfit-preview.png";
          link.href = after.current.toDataURL("image/png");
          link.click();
        }}>{copy.download}</button>
        {!ai && <button type="button" className="button button-outline" aria-expanded={editing}
          aria-controls="fitting-placement" onClick={() => setEditing(!editing)}>{copy.adjust}</button>}
      </div>
      {!ai && <fieldset id="fitting-placement" className="fitting-placement" hidden={!editing}>
        <legend className="sr-only">{copy.adjust}</legend>
        {preview.layers.length > 1 && <label className="fitting-field">{copy.editPiece}
          <select value={category} onChange={(event) => setActive(event.currentTarget.value as TryOnCategory)}>
            {preview.layers.map(({ category, choice }) => <option key={category} value={category}>
              {getProduct(choice.id)?.name[locale]}
            </option>)}
          </select>
        </label>}
        {placement && <div className="fitting-placement-sliders">
          {([["x", copy.horizontal, 0, 100], ["y", copy.vertical, 0, 100], ["scale", copy.scale, scaleRange.min, scaleRange.max]] as const)
            .map(([axis, label, min, max]) => <label key={axis}>
              <span>{label}</span><input type="range" min={min} max={max} value={placement[axis]} aria-valuetext={`${placement[axis]}%`}
                onChange={(event) => update({ ...placement, [axis]: Number(event.currentTarget.value) })} />
            </label>)}
        </div>}
        <button type="button" className="button button-outline" onClick={() => setPlacements(defaults())}>{copy.reset}</button>
      </fieldset>}
    </>}
  </div>;
}
