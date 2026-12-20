"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CROP_MAX_ZOOM,
  CROP_MIN_ZOOM,
  computeCropRect,
  cropOutputSize,
} from "./avatar-crop";

/**
 * PR05 — square avatar cropper.
 *
 * Shown after the member picks a file. The image is previewed inside a square
 * viewport; the member can zoom (1×–3×) and drag to pan. «تأیید برش» draws the
 * chosen square onto a 512×512 canvas and hands the resulting blob to the
 * caller for upload. «لغو» closes without touching the current avatar.
 *
 * The geometry lives in `avatar-crop.ts` (pure, unit-tested); this component
 * only wires pointer/keyboard input and the canvas draw.
 */
export function AvatarCropper({
  file,
  onConfirm,
  onCancel,
  busy = false,
}: {
  file: File;
  onConfirm: (blob: Blob) => void | Promise<void>;
  onCancel: () => void;
  busy?: boolean;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [error, setError] = useState<string | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    setNatural(null);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setError(null);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  const onImageLoad = useCallback(() => {
    const img = imgRef.current;
    if (!img) return;
    if (!img.naturalWidth || !img.naturalHeight) {
      setError("فایل تصویر خوانده نشد");
      return;
    }
    setNatural({ w: img.naturalWidth, h: img.naturalHeight });
  }, []);

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!natural) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = dragRef.current;
    if (!d || !natural) return;
    const box = e.currentTarget.getBoundingClientRect();
    const size = Math.max(1, Math.min(box.width, box.height));
    // Dragging right moves the image right → the crop window moves left.
    const nx = d.ox - ((e.clientX - d.x) / size) * 2;
    const ny = d.oy - ((e.clientY - d.y) / size) * 2;
    setOffset({ x: Math.max(-1, Math.min(1, nx)), y: Math.max(-1, Math.min(1, ny)) });
  }

  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    dragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* pointer already released */
    }
  }

  async function confirm() {
    const img = imgRef.current;
    if (!img || !natural) return;
    const rect = computeCropRect(natural.w, natural.h, zoom, offset.x, offset.y);
    const out = cropOutputSize();
    const canvas = document.createElement("canvas");
    canvas.width = out;
    canvas.height = out;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setError("برش تصویر در این مرورگر ممکن نیست");
      return;
    }
    ctx.drawImage(img, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, out, out);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.9),
    );
    if (!blob) {
      setError("ساخت تصویر برش‌خورده ناموفق بود");
      return;
    }
    await onConfirm(blob);
  }

  // Preview transform: the image is scaled so the crop square fills the box.
  const previewStyle: React.CSSProperties | undefined = natural
    ? (() => {
        const rect = computeCropRect(natural.w, natural.h, zoom, offset.x, offset.y);
        // Position the full image so the crop rect maps onto the square box.
        const scale = 100 / rect.sw; // percent of box per source pixel
        return {
          width: `${natural.w * scale}%`,
          height: `${natural.h * scale}%`,
          left: `${-rect.sx * scale}%`,
          top: `${-rect.sy * scale}%`,
        };
      })()
    : undefined;

  return (
    <div className="avatar-cropper" role="dialog" aria-modal="true" aria-label="برش تصویر آواتار">
      <div
        className="avatar-cropper__stage"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {url ? (
          <img
            ref={imgRef}
            src={url}
            alt=""
            onLoad={onImageLoad}
            onError={() => setError("فایل تصویر خوانده نشد")}
            className="avatar-cropper__img"
            style={previewStyle}
            draggable={false}
          />
        ) : null}
        <span className="avatar-cropper__frame" aria-hidden="true" />
      </div>

      <label className="avatar-cropper__zoom">
        <span>بزرگ‌نمایی</span>
        <input
          type="range"
          min={CROP_MIN_ZOOM}
          max={CROP_MAX_ZOOM}
          step={0.05}
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
          aria-label="بزرگ‌نمایی تصویر"
        />
      </label>

      <p className="hint">تصویر را بکش تا جای دلخواه در کادر مربعی قرار بگیرد.</p>
      {error ? (
        <p className="hint hint--error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="avatar-cropper__actions">
        <button type="button" className="btn btn--soft btn--sm" onClick={onCancel} disabled={busy}>
          لغو
        </button>
        <button
          type="button"
          className="btn btn--sm"
          onClick={confirm}
          disabled={busy || !natural}
        >
          {busy ? "در حال بارگذاری…" : "تأیید برش"}
        </button>
      </div>
    </div>
  );
}
