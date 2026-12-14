"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { BookStamp } from "@/lib/passport/book-types";

/**
 * «مُهرهای گذرنامه» — a 1080×1920 (9:16) share card of the owner's REAL vintage
 * passport stamps.
 *
 * Owner directive 2026-12-14:
 *  - Vertical 9:16 with a safe margin.
 *  - Colours/texture only from the allowed single-colour inks plus vintage
 *    paper/print — no colour stickers, gradients or 3-D shadows.
 *  - The PNG export keeps Persian text and details correct and clear; the UI
 *    controls never appear in the exported image (they live outside the canvas).
 *  - No fake stamps: only the owner's actually-issued stamps are drawn.
 *
 * The stamps are the real server-rendered SVGs (with the owner's real date and
 * serial), loaded as images and drawn onto the canvas. If an image fails to
 * load, that stamp is skipped — never replaced with a placeholder.
 */

const W = 1080;
const H = 1920;
const SAFE = 96;
const PAPER = "#efe6d3";
const PAPER_EDGE = "#d9cbb0";
const INK = "#272723";
const INK_SOFT = "#4b382d";

interface VintageStoryCardProps {
  stamps: BookStamp[];
  /** Owner display name (first name), or null. */
  name: string | null;
  /** Public profile URL for the caption. */
  profileUrl: string;
}

/** Load an image from a URL; resolves null on failure (never throws). */
function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Draw the vintage paper background with a subtle print texture. */
function drawPaper(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  // Fine horizontal print lines (single-colour, low opacity).
  ctx.strokeStyle = "rgba(39, 39, 35, 0.03)";
  ctx.lineWidth = 1;
  for (let y = 0; y < H; y += 4) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  // Aged edge vignette (no gradient fill — a thin double border).
  ctx.strokeStyle = PAPER_EDGE;
  ctx.lineWidth = 3;
  ctx.strokeRect(SAFE / 2, SAFE / 2, W - SAFE, H - SAFE);
  ctx.lineWidth = 1;
  ctx.strokeRect(SAFE / 2 + 8, SAFE / 2 + 8, W - SAFE - 16, H - SAFE - 16);
}

/** Draw the header: brand + class + owner name. */
function drawHeader(ctx: CanvasRenderingContext2D, name: string | null) {
  ctx.save();
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  ctx.font = "700 44px Bonyan, Vazirmatn, system-ui, sans-serif";
  ctx.fillText("PLANChie PASSPORT", W / 2, SAFE + 70);
  ctx.font = "500 26px Bonyan, Vazirmatn, system-ui, sans-serif";
  ctx.fillStyle = INK_SOFT;
  ctx.fillText("CLASS I", W / 2, SAFE + 112);

  if (name) {
    ctx.direction = "rtl";
    ctx.fillStyle = INK;
    ctx.font = "700 52px Bonyan, Vazirmatn, system-ui, sans-serif";
    ctx.fillText(name, W / 2, SAFE + 200);
  }
  // Divider.
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SAFE + 40, SAFE + 240);
  ctx.lineTo(W - SAFE - 40, SAFE + 240);
  ctx.stroke();
  ctx.restore();
}

/** Draw the footer: total count + profile URL. */
function drawFooter(ctx: CanvasRenderingContext2D, total: number, profileUrl: string) {
  ctx.save();
  ctx.strokeStyle = "rgba(39, 39, 35, 0.3)";
  ctx.lineWidth = 1;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(SAFE + 40, H - SAFE - 120);
  ctx.lineTo(W - SAFE - 40, H - SAFE - 120);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.fillStyle = INK_SOFT;
  ctx.font = "600 30px Bonyan, Vazirmatn, system-ui, sans-serif";
  ctx.fillText(`${total} مُهر از ۳۰ مُهر گذرنامه`, W / 2, H - SAFE - 70);
  ctx.font = "500 24px Bonyan, Vazirmatn, system-ui, sans-serif";
  ctx.fillStyle = "rgba(75, 56, 45, 0.7)";
  ctx.fillText(profileUrl, W / 2, H - SAFE - 30);
  ctx.restore();
}

export function VintageStoryCard({ stamps, name, profileUrl }: VintageStoryCardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const render = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    setReady(false);
    setFailed(false);

    drawPaper(ctx);
    drawHeader(ctx, name);

    // Load the real stamp SVGs (owner's real date/serial).
    const images = await Promise.all(
      stamps.map((s) => loadImage(`/api/passport/stamps/${s.stampId}/svg`)),
    );

    // Grid: 3 columns, up to 9 stamps on the card (3×3), safe margins.
    const cols = 3;
    const cell = (W - SAFE * 2 - 40) / cols;
    const gridTop = SAFE + 300;
    const maxRows = 3;
    const maxStamps = cols * maxRows;
    let drawn = 0;
    for (let i = 0; i < images.length && drawn < maxStamps; i++) {
      const img = images[i];
      if (!img) continue; // skip a failed stamp — never a placeholder
      const col = drawn % cols;
      const row = Math.floor(drawn / cols);
      const x = SAFE + 20 + col * cell;
      const y = gridTop + row * cell;
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.drawImage(img, x + 8, y + 8, cell - 16, cell - 16);
      ctx.restore();
      drawn++;
    }

    drawFooter(ctx, stamps.length, profileUrl);
    setReady(true);
  }, [stamps, name, profileUrl]);

  useEffect(() => {
    void render();
  }, [render]);

  const download = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || !ready) return;
    setDownloading(true);
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/png"),
      );
      if (!blob) {
        setFailed(true);
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "planchie-passport-stamps.png";
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  }, [ready]);

  return (
    <div className="vintage-story">
      <div className="vintage-story__stage">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="vintage-story__canvas"
          aria-label="کارت استوری مُهرهای گذرنامه"
          role="img"
        />
        {!ready && !failed ? (
          <div className="vintage-story__loading" role="status">
            در حال ساخت کارت…
          </div>
        ) : null}
        {failed ? (
          <div className="vintage-story__error" role="alert">
            ساخت کارت ممکن نشد. دوباره تلاش کن.
          </div>
        ) : null}
      </div>
      <div className="vintage-story__actions">
        <button
          type="button"
          className="btn btn--soft"
          onClick={download}
          disabled={!ready || downloading}
        >
          {downloading ? "در حال آماده‌سازی…" : "دانلود تصویر ۹:۱۶"}
        </button>
      </div>
    </div>
  );
}
