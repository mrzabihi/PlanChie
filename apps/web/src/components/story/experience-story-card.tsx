"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Client-side mirror of the core `ExperienceStoryData` type. Defined here (not
 * imported from the core barrel) so the client bundle never pulls node:crypto.
 * The server page builds the data with the core builder and passes it in.
 */
export interface ExperienceStoryData {
  experienceId: string;
  title: string;
  city?: string;
  venueName?: string;
  dateLabel?: string;
  categoryLabel?: string;
  coverImageUrl?: string;
  mapSnapshotUrl?: string;
  routePolyline?: string;
  routeStartLabel?: string;
  routeEndLabel?: string;
  companions?: { displayName?: string; avatarUrl?: string; canAppearInStory: boolean }[];
  passportStamp?: { label: string; imageUrl?: string };
  shareUrl: string;
  locationVisibility: "exact" | "city" | "hidden";
}

/**
 * Experience story card — a 1080×1920 (9:16) PNG built from ONE experience's
 * real data (owner directive 2026-12-14).
 *
 * Honesty: every field is optional; a field with no real source is simply not
 * drawn. No fabricated city, date, route, companion, or stamp. Privacy is
 * already applied server-side by `buildExperienceStory` — this component only
 * renders what it is given.
 *
 * Rendering is on a real <canvas> at the exact export size, so the preview is
 * exactly what downloads. The background photo is the only thing a filter
 * touches; text is always drawn on top at full contrast.
 */

type Filter = "warm" | "neutral" | "green";

const W = 1080;
const H = 1920;
const SAFE_TOP = 220;
const SAFE_BOTTOM = 240;
const PAD = 88;

const FILTERS: { id: Filter; label: string; overlay: string; alpha: number }[] = [
  { id: "warm", label: "گرم", overlay: "#c98a3a", alpha: 0.16 },
  { id: "neutral", label: "خنثی", overlay: "#000000", alpha: 0.06 },
  { id: "green", label: "سبز ملایم", overlay: "#2f5d3a", alpha: 0.18 },
];

export function ExperienceStoryCard({ data }: { data: ExperienceStoryData }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [filter, setFilter] = useState<Filter>("warm");
  const [bg, setBg] = useState<HTMLImageElement | null>(null);
  const [bgLoaded, setBgLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!data.coverImageUrl) {
      setBg(null);
      setBgLoaded(true);
      return;
    }
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      setBg(image);
      setBgLoaded(true);
    };
    image.onerror = () => {
      setBg(null);
      setBgLoaded(true);
    };
    image.src = data.coverImageUrl;
  }, [data.coverImageUrl]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const cream = "#f8f5ef";
    const ink = "#1a1a1a";
    const forest = "#2f5d3a";
    const gold = "#c6a154";
    const muted = "#6b6355";

    ctx.clearRect(0, 0, W, H);

    // ── Background: the experience photo, cover-fit, or a brand gradient ──
    if (bg) {
      const scale = Math.max(W / bg.width, H / bg.height);
      const dw = bg.width * scale;
      const dh = bg.height * scale;
      ctx.drawImage(bg, (W - dw) / 2, (H - dh) / 2, dw, dh);
      // Filter overlay — affects only the photo.
      const f = FILTERS.find((x) => x.id === filter)!;
      ctx.save();
      ctx.globalAlpha = f.alpha;
      ctx.fillStyle = f.overlay;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, "#2f5d3a");
      grad.addColorStop(1, "#16281c");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    // Legibility scrim — a soft dark gradient at the bottom for the info panel.
    const scrim = ctx.createLinearGradient(0, H * 0.42, 0, H);
    scrim.addColorStop(0, "rgba(10,14,10,0)");
    scrim.addColorStop(0.55, "rgba(10,14,10,0.55)");
    scrim.addColorStop(1, "rgba(10,14,10,0.86)");
    ctx.fillStyle = scrim;
    ctx.fillRect(0, H * 0.42, W, H * 0.58);

    // ── Brand mark — top-right inside the safe area ──
    ctx.save();
    ctx.fillStyle = "rgba(255,253,248,0.16)";
    roundRect(ctx, W - PAD - 280, SAFE_TOP - 30, 280, 84, 42);
    ctx.fill();
    ctx.fillStyle = "#f6f0e6";
    ctx.font = "700 38px Vazirmatn, system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.direction = "rtl";
    ctx.fillText("پلن‌چیه؟", W - PAD - 36, SAFE_TOP + 14);
    ctx.restore();

    // ── Real passport stamp — circular, top-left, only when earned ──
    if (data.passportStamp) {
      const cx = PAD + 96;
      const cy = SAFE_TOP + 96;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((-0.14 * Math.PI) / 1);
      ctx.strokeStyle = "#3f6fa8";
      ctx.fillStyle = "rgba(63,111,168,0.12)";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, 92, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 78, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#3f6fa8";
      ctx.font = "800 30px Vazirmatn, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.direction = "rtl";
      const stampLines = wrapText(ctx, data.passportStamp.label, 130, 2);
      stampLines.forEach((line, i) => {
        ctx.fillText(line, 0, (i - (stampLines.length - 1) / 2) * 36);
      });
      ctx.restore();
    }

    // ── Info panel — frosted glass card near the bottom ──
    const panelX = PAD;
    const panelW = W - PAD * 2;
    const panelH = 560;
    const panelY = H - SAFE_BOTTOM - panelH;
    ctx.save();
    ctx.fillStyle = "rgba(248,245,239,0.14)";
    roundRect(ctx, panelX, panelY, panelW, panelH, 40);
    ctx.fill();
    ctx.strokeStyle = "rgba(248,245,239,0.28)";
    ctx.lineWidth = 2;
    roundRect(ctx, panelX, panelY, panelW, panelH, 40);
    ctx.stroke();
    ctx.restore();

    // Title — RTL, wrapped, inside the panel.
    let y = panelY + 96;
    ctx.textAlign = "right";
    ctx.direction = "rtl";
    ctx.fillStyle = "#fbf8f1";
    ctx.font = "800 66px Vazirmatn, system-ui, sans-serif";
    const titleLines = wrapText(ctx, data.title, panelW - 96, 2);
    for (const line of titleLines) {
      ctx.fillText(line, panelX + panelW - 48, y);
      y += 78;
    }

    // Meta line: category · date (only what exists).
    const metaParts = [data.categoryLabel, data.dateLabel].filter(Boolean) as string[];
    if (metaParts.length > 0) {
      ctx.fillStyle = "#e6dcc4";
      ctx.font = "600 38px Vazirmatn, system-ui, sans-serif";
      ctx.fillText(metaParts.join("  ·  "), panelX + panelW - 48, y + 6);
      y += 62;
    }

    // Location line — venue/city only, never the exact address; hidden → none.
    const loc = locationLine(data);
    if (loc) {
      ctx.fillStyle = "#d9c79a";
      ctx.font = "600 36px Vazirmatn, system-ui, sans-serif";
      ctx.fillText(loc, panelX + panelW - 48, y + 6);
      y += 58;
    }

    // Companions — names only, consented ones (already filtered).
    if (data.companions && data.companions.length > 0) {
      const names = data.companions.map((c) => c.displayName).filter(Boolean) as string[];
      if (names.length > 0) {
        ctx.fillStyle = "#cfc6b2";
        ctx.font = "500 32px Vazirmatn, system-ui, sans-serif";
        ctx.fillText(`همراهان: ${names.join("، ")}`, panelX + panelW - 48, y + 6);
      }
    }

    // Footer — brand line + share URL (only when public).
    ctx.fillStyle = "#f6f0e6";
    ctx.font = "600 34px Vazirmatn, system-ui, sans-serif";
    ctx.fillText("تجربه‌ای که ثبت شد", panelX + panelW - 48, panelY + panelH - 44);
    if (data.shareUrl) {
      ctx.fillStyle = "#b8ae9c";
      ctx.font = "500 28px Vazirmatn, system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.direction = "ltr";
      ctx.fillText(data.shareUrl.replace(/^https?:\/\//, ""), panelX + 48, panelY + panelH - 44);
    }

    // Gold hairline accent at the very bottom.
    ctx.fillStyle = gold;
    ctx.fillRect(0, H - 8, W, 8);
    void cream;
    void ink;
    void forest;
    void muted;
  }, [bg, filter, data]);

  useEffect(() => {
    if (!bgLoaded) return;
    const run = () => draw();
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(run).catch(run);
    } else {
      run();
    }
  }, [draw, bgLoaded]);

  async function toBlob(): Promise<Blob | null> {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    return new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
  }

  async function download() {
    setBusy(true);
    setError(null);
    try {
      const blob = await toBlob();
      if (!blob) {
        setError("ساخت تصویر ممکن نشد؛ دوباره تلاش کن");
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `planchie-experience-${data.experienceId}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError("ساخت تصویر ممکن نشد؛ دوباره تلاش کن");
    } finally {
      setBusy(false);
    }
  }

  async function shareImage() {
    setBusy(true);
    setError(null);
    try {
      const blob = await toBlob();
      if (!blob) {
        setError("ساخت تصویر ممکن نشد؛ دوباره تلاش کن");
        return;
      }
      const file = new File([blob], `planchie-experience-${data.experienceId}.png`, {
        type: "image/png",
      });
      if (typeof navigator !== "undefined" && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: data.title });
        return;
      }
      // No file share support → download with guidance.
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      // user cancelled — not an error
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    if (!data.shareUrl) return;
    try {
      await navigator.clipboard.writeText(data.shareUrl);
      setError(null);
    } catch {
      setError("کپی پیوند ممکن نشد");
    }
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
            aria-label="پیش‌نمایش کارت استوری تجربه"
            role="img"
          />
        </div>
        <p className="story__hint">
          اندازهٔ خروجی: ۱۰۸۰×۱۹۲۰ (۹:۱۶) — متن‌ها داخل ناحیهٔ امن اینستاگرام قرار دارند.
        </p>
      </div>

      <div className="story__controls">
        <fieldset className="story__group">
          <legend>فیلتر پس‌زمینه</legend>
          <div className="story__segmented" role="group" aria-label="فیلتر پس‌زمینه">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                className={filter === f.id ? "is-active" : ""}
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </fieldset>

        {error && (
          <p className="story__error" role="alert">
            {error}
          </p>
        )}

        <div className="story__actions">
          <button type="button" className="btn" onClick={shareImage} disabled={busy}>
            {busy ? "در حال آماده‌سازی…" : "اشتراک‌گذاری تصویر"}
          </button>
          <button type="button" className="story__download" onClick={download} disabled={busy}>
            دانلود تصویر
          </button>
          {data.shareUrl ? (
            <button type="button" className="story__download" onClick={copyLink} disabled={busy}>
              کپی پیوند تجربه
            </button>
          ) : null}
        </div>

        <p className="story__note">
          تصویر و پیوند دو اقدام جدا هستند. انتشار تصویر، تجربهٔ خصوصی یا گذرنامهٔ تو را عمومی
          نمی‌کند.
        </p>
      </div>
    </div>
  );
}

function locationLine(data: ExperienceStoryData): string | undefined {
  if (data.locationVisibility === "hidden") return undefined;
  const parts = [data.venueName, data.city].filter(Boolean);
  return parts.length > 0 ? parts.join("، ") : undefined;
}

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
