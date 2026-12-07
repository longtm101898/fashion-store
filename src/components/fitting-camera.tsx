"use client";

import { useEffect, useRef, useState } from "react";
import { getFittingCopy } from "@/lib/fitting-copy";
import type { Locale } from "@/lib/store";

export function FittingCamera({ locale, onPhoto }: { locale: Locale; onPhoto: (blob: Blob) => void }) {
  const copy = getFittingCopy(locale);
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let disposed = false;
    let stream: MediaStream | undefined;
    async function open() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 } }, audio: false });
        if (disposed) stream.getTracks().forEach((track) => track.stop());
        else if (video.current) video.current.srcObject = stream;
      } catch {
        if (!disposed) setFailed(true);
      }
    }
    void open();
    return () => {
      disposed = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  function capture() {
    const element = video.current;
    if (!element?.videoWidth || !element.videoHeight) return;
    const canvas = document.createElement("canvas");
    canvas.width = element.videoWidth;
    canvas.height = element.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) { setFailed(true); return; }
    context.drawImage(element, 0, 0);
    canvas.toBlob((blob) => { if (video.current && blob) onPhoto(blob); }, "image/jpeg", 0.9);
  }

  return failed ? <p role="alert" className="field-error">{copy.cameraError}</p> : <div className="fitting-camera">
    <video ref={video} autoPlay muted playsInline aria-label={copy.camera} onLoadedData={() => setReady(true)} />
    {!ready && <p role="status">{copy.cameraWait}</p>}
    <button type="button" className="button button-ink" onClick={capture} disabled={!ready}>{copy.capture}</button>
  </div>;
}
