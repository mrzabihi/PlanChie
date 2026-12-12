"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Story card generator — a 1080×1920 (9:16) PNG for Instagram Story.
 *
 * This is a SHARE CARD, not a ticket. It carries only public-safe event data:
 * title, Jalali date/time, allowed public location, host name, and the brand
 * mark. It NEVER contains a QR, an invite token, a guest name, a payment
 * status, or an exact address. The admission QR lives only on `/tickets/[id]`.
 *
 * Rendering is done on a real <canvas> at the exact export size, so what the
 * user previews is what they download — no CSS-to-image approximation.
 */

export interface StoryCardData {
  title: string;
  /** Jalali date string, e.g. «جمعه ۲۱ آذر ۱۴۰۴». */
  dateLabel: string | null;
  /** Local time string, e.g. «۱۹:۳۰». */
  timeLabel: string | null;
  /** Public-safe location summary (city/neighbourhood), never an exact address. */
  location: string | null;
  hostName: string | null;
  /** Absolute URL of the event image (sticker or uploaded cover). */
  imageSrc: string | null;
  /** Public event URL for the caption / link sticker. */
  eventUrl: string;
  /** Short invitation line. */
  tagline: string;
}

type Theme = "light" | "dark";

const W = 1080;
const H = 1920;
/** Instagram Story safe area: keep text within the central band. */
const SAFE_TOP = 250;
const SAFE_BOTTOM = 250;
const PAD = 96;

export function StoryCard({ data }: { data: StoryCardData }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [theme, setTheme] = useState<Theme>("light");
  const [showHost, setShowHost] = useState(true);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load the event image once.
  useEffect(() => {
    if (!data.imageSrc) {
      setImg(null);
      setImageLoaded(true);
      return;
    }
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      setImg(image);
      setImageLoaded(true);
    };
    image.onerror = () => {
      setImg(null);
      setImageLoaded(true);
    };
    image.src = data.imageSrc;
  }, [data.imageSrc]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dark = theme === "dark";
    const bg = dark ? "#141210" : "#f8f5ef";
    const ink = dark ? "#f6f0e6" : "#1a1a1a";
    const muted = dark ? "#b8ae9c" : "#6b6355";
    const gold = "#c6a154";

    ctx.clearRect(0, 0, W, H);

    // Background
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Image band — top 55% of the canvas, cropped to fill.
    const bandH = Math.round(H * 0.55);
    if (img) {
      const scale = Math.max(W / img.width, bandH / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      const dx = (W - dw) / 2;
      const dy = (bandH - dh) / 2;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, bandH);
      ctx.clip();
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.restore();
      // Gradient scrim so the title below stays readable.
      const grad = ctx.createLinearGradient(0, bandH * 0.55, 0, bandH);
      grad.addColorStop(0, "rgba(0,0,0,0)");
      grad.addColorStop(1, dark ? "rgba(20,18,16,0.85)" : "rgba(248,245,239,0.9)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, bandH * 0.55, W, bandH * 0.45);
    } else {
      // Branded fallback band — gold gradient, no fake imagery.
      const grad = ctx.createLinearGradient(0, 0, W, bandH);
      grad.addColorStop(0, "#d9b36a");
      grad.addColorStop(1, "#c6a154");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, bandH);
    }

    // Brand mark — top-left inside the safe area, on a contrast-safe chip.
    ctx.save();
    ctx.fillStyle = dark ? "rgba(20,18,16,0.55)" : "rgba(255,253,248,0.82)";
    roundRect(ctx, PAD, SAFE_TOP - 40, 300, 92, 46);
    ctx.fill();
    ctx.fillStyle = ink;
    ctx.font = "700 40px Vazirmatn, system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.direction = "rtl";
    ctx.fillText("پلن‌چیه؟", PAD + 260, SAFE_TOP + 6);
    ctx.restore();

    // Text block starts below the image band.
    let y = bandH + 90;
    ctx.textAlign = "right";
    ctx.direction = "rtl";

    // Title — wrap to at most 3 lines.
    ctx.fillStyle = ink;
    ctx.font = "800 76px Vazirmatn, system-ui, sans-serif";
    const titleLines = wrapText(ctx, data.title, W - PAD * 2, 3);
    for (const line of titleLines) {
      ctx.fillText(line, W - PAD, y);
      y += 96;
    }

    y += 24;

    // Date + time
    if (data.dateLabel) {
      ctx.fillStyle = gold;
      ctx.font = "700 46px Vazirmatn, system-ui, sans-serif";
      const when = data.timeLabel ? `${data.dateLabel} · ${data.timeLabel}` : data.dateLabel;
      ctx.fillText(when, W - PAD, y);
      y += 74;
    }

    // Location
    if (data.location) {
      ctx.fillStyle = muted;
      ctx.font = "500 42px Vazirmatn, system-ui, sans-serif";
      ctx.fillText(data.location, W - PAD, y);
      y += 68;
    }

    // Host
    if (showHost && data.hostName) {
      ctx.fillStyle = muted;
      ctx.font = "500 40px Vazirmatn, system-ui, sans-serif";
      ctx.fillText(`میزبان: ${data.hostName}`, W - PAD, y);
      y += 64;
    }

    // Tagline — pinned near the bottom safe area.
    ctx.fillStyle = ink;
    ctx.font = "600 44px Vazirmatn, system-ui, sans-serif";
    const tagY = H - SAFE_BOTTOM - 40;
    ctx.fillText(data.tagline, W - PAD, tagY);

    // Footer URL — small, muted, above the bottom safe line.
    ctx.fillStyle = muted;
    ctx.font = "500 32px Vazirmatn, system-ui, sans-serif";
    ctx.fillText("planchie.com", W - PAD, H - SAFE_BOTTOM + 40);
  }, [img, theme, showHost, data]);

  useEffect(() => {
    if (!imageLoaded) return;
    // Wait for the brand font so Persian text is measured with the real face.
    const run = () => draw();
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(run).catch(run);
    } else {
      run();
    }
  }, [draw, imageLoaded]);

  async function download() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setBusy(true);
    setError(null);
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/png"),
      );
      if (!blob) {
        setError("ساخت تصویر ممکن نشد. دوباره تلاش کن.");
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `planchie-story-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError("ساخت تصویر ممکن نشد. دوباره تلاش کن.");
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // Web Share with files where supported; otherwise fall back to download.
    if (typeof navigator !== "undefined" && navigator.canShare) {
      try {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), "image/png"),
        );
        if (blob) {
          const file = new File([blob], "planchie-story.png", { type: "image/png" });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              files: [file],
              title: data.title,
              text: data.tagline,
            });
            return;
          }
        }
      } catch {
        // user cancelled or share failed — fall through to download
      }
    }
    await download();
  }

  return (
    <div className="story">
      <div className="story__preview">
        <div className="story__frame">
          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            className="story__canvas"
            aria-label={`پیش‌نمایش کارت استوری برای ${data.title}`}
            role="img"
          />
        </div>
        <p className="story__hint">
          اندازهٔ خروجی: ۱۰۸۰×۱۹۲۰ (۹:۱۶) — متن‌ها داخل ناحیهٔ امن اینستاگرام قرار دارند.
        </p>
      </div>

      <div className="story__controls">
        <fieldset className="story__group">
          <legend>تم کارت</legend>
          <div className="story__segmented" role="group" aria-label="تم کارت">
            <button
              type="button"
              className={theme === "light" ? "is-active" : ""}
              aria-pressed={theme === "light"}
              onClick={() => setTheme("light")}
            >
              روشن
            </button>
            <button
              type="button"
              className={theme === "dark" ? "is-active" : ""}
              aria-pressed={theme === "dark"}
              onClick={() => setTheme("dark")}
            >
              تیره
            </button>
          </div>
        </fieldset>

        {data.hostName && (
          <label className="story__toggle">
            <input
              type="checkbox"
              checked={showHost}
              onChange={(e) => setShowHost(e.target.checked)}
            />
            <span>نمایش نام میزبان</span>
          </label>
        )}

        {error && (
          <p className="story__error" role="alert">
            {error}
          </p>
        )}

        <div className="story__actions">
          <button type="button" className="btn" onClick={share} disabled={busy}>
            {busy ? "در حال آماده‌سازی…" : "اشتراک‌گذاری / دانلود"}
          </button>
          <button type="button" className="story__download" onClick={download} disabled={busy}>
            دانلود تصویر
          </button>
        </div>

        <p className="story__note">
          این کارت برای معرفی رویداد است و بلیت ورود نیست. برای انتشار در استوری،
          تصویر را دانلود کن و در اینستاگرام به‌صورت Story منتشر کن؛ لینک رویداد را
          می‌توانی با Link Sticker اضافه کنی.
        </p>
      </div>
    </div>
  );
}

// ── canvas helpers ────────────────────────────────────────────────────────

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    } else {
      current = test;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}
