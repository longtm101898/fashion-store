"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { getProduct, type TryOnCategory } from "@/lib/catalog";
import type { getFittingCopy } from "@/lib/fitting-copy";
import { comparisonSides, defaultLookPlacements, lookSlots, type LookPlacements, type LookSlot } from "@/lib/fitting-looks";
import { constrainPlacement, frame, scaleRange, type Placement } from "@/lib/fitting-overlay";
import { paintPreview, type Preview } from "@/lib/fitting-overlay-client";
import type { Locale } from "@/lib/store";

type Copy = ReturnType<typeof getFittingCopy>;
type RenderedLook = { id: LookSlot; slot: LookSlot; preview: Preview; placements: LookPlacements };

function sourceFor(preview: Preview, copy: Copy) {
  if (preview.aiSample) return { label: copy.aiSource, note: copy.aiNote };
  const poses = preview.fitted?.poses;
  if (!poses) return { label: copy.overlaySource, note: copy.poseFallback };
  return preview.layers.every(({ category }) => poses[category])
    ? { label: copy.poseSource, note: copy.poseFitted }
    : { label: copy.partialSource, note: copy.posePartial };
}

export function Comparison({ looks, active, onActiveChange, onPlacementChange, failed, copy, locale }: {
  looks: Partial<Record<LookSlot, RenderedLook>>; active: LookSlot; onActiveChange: (slot: LookSlot) => void;
  onPlacementChange: (slot: LookSlot, placements: LookPlacements) => void;
  failed: boolean; copy: Copy; locale: Locale;
}) {
  const before = useRef<HTMLCanvasElement>(null);
  const after = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; start: Placement } | null>(null);
  const [position, setPosition] = useState(50);
  const [editingId, setEditingId] = useState<LookSlot>();
  const [categories, setCategories] = useState<Partial<Record<LookSlot, TryOnCategory>>>({});
  const { left, right } = comparisonSides(looks);
  const focused = looks[active] ?? right;
  const id = focused?.id;
  const preview = focused?.preview;
  const category = id && (categories[id] ?? preview?.layers.at(-1)?.category);
  const placement = focused && category ? focused.placements[category] : undefined;
  const ready = !!right && !failed;
  const editing = !!id && editingId === id;
  const editingLeft = editing && left?.id === id;
  const ai = !!preview?.aiSample;
  const leftSource = left && sourceFor(left.preview, copy);
  const rightSource = right && sourceFor(right.preview, copy);
  const leftLabel = left && leftSource ? `${copy.looks[left.slot]} · ${leftSource.label}` : copy.original;
  const rightLabel = right && rightSource ? `${copy.looks[right.slot]} · ${rightSource.label}` : "";
  const sourceNotes = [...new Set([leftSource?.note, rightSource?.note].filter(Boolean))].join(" ");

  useLayoutEffect(() => {
    if (!right || !before.current || !after.current) return;
    if (left) {
      paintPreview(before.current, left.preview, left.placements);
    } else {
      const context = before.current.getContext("2d")!;
      context.clearRect(0, 0, frame.width, frame.height);
      context.drawImage(right.preview.original, 0, 0);
    }
    paintPreview(after.current, right.preview, right.placements);
  }, [left, right]);

  function update(next: Placement) {
    if (focused && category) onPlacementChange(focused.slot, { ...focused.placements, [category]: constrainPlacement(next) });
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
      {failed ? copy.frameError : ready ? `${copy.frameReady} ${sourceNotes}` : copy.frameLoading}
    </p>
    <div className="fitting-comparison-labels" aria-hidden="true">
      <span>{editing && !editingLeft ? "" : leftLabel}</span><span>{editingLeft ? "" : rightLabel}</span>
    </div>
    <div className={`fitting-split${!ready && !failed ? " skeleton-block" : ""}`} aria-busy={!ready && !failed || undefined} style={{ "--split": `${editing ? (editingLeft ? 100 : 0) : position}%` } as CSSProperties}>
      {!ready && !failed && <div aria-hidden="true" className="fitting-placeholder" />}
      {ready && <div className="fitting-frames">
        <canvas className="fitting-before" ref={before} {...frame} role="img" aria-label={leftLabel} hidden={editing && !editingLeft} />
        <canvas className="fitting-after" ref={after} {...frame} role="img" aria-label={rightLabel} hidden={editingLeft} />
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
          aria-label={copy.slider} aria-valuetext={`${rightLabel}: ${100 - position}%`} aria-describedby="fitting-range-hint"
          onChange={(event) => setPosition(Number(event.currentTarget.value))} />
        <span className="fitting-divider" aria-hidden="true">
          <span className="fitting-handle"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 8-4 4 4 4m6-8 4 4-4 4" /></svg></span>
        </span>
      </>)}
    </div>
    {ready && focused && preview && <>
      <p id="fitting-range-hint" className="fitting-note">{editing ? copy.dragPiece : copy.resultHint}</p>
      <div className="fitting-result-actions">
        <button type="button" className="button button-outline" onClick={() => {
          const canvas = left?.id === id ? before.current : after.current;
          if (!canvas) return;
          const link = document.createElement("a");
          link.download = "ltm-outfit-preview.png";
          link.href = canvas.toDataURL("image/png");
          link.click();
        }}>{left ? `${copy.download} · ${copy.looks[focused.slot]}` : copy.download}</button>
        {!ai && <button type="button" className="button button-outline" aria-expanded={editing}
          aria-controls="fitting-placement" onClick={() => setEditingId(editing ? undefined : id)}>{copy.adjust}</button>}
        {left && <div className="fitting-look-switch fitting-result-switch" role="group" aria-label={copy.resultLook}>
          {lookSlots.map((slot) => <button key={slot} type="button" className="button button-outline"
            aria-pressed={focused.slot === slot} onClick={() => {
              setEditingId(undefined);
              onActiveChange(slot);
            }}>{copy.looks[slot]}</button>)}
        </div>}
      </div>
      {!ai && <fieldset id="fitting-placement" className="fitting-placement" hidden={!editing}>
        <legend className="sr-only">{copy.adjust}</legend>
        {preview.layers.length > 1 && <label className="fitting-field">{copy.editPiece}
          <select value={category} onChange={(event) => {
            const next = event.currentTarget.value as TryOnCategory;
            setCategories((current) => ({ ...current, [focused.id]: next }));
          }}>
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
        <button type="button" className="button button-outline"
          onClick={() => onPlacementChange(focused.slot, defaultLookPlacements())}>{copy.reset}</button>
      </fieldset>}
    </>}
  </div>;
}
