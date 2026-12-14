"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Passport story card — a 1080×1920 (9:16) PNG for Instagram Story.
 *
 * Renders the owner's OWN passport identity: their real active avatar/photo,
 * name, city, experience count, and the «آماده به کار» stamp when earned. It is
 * a personal share card, not a ticket: it carries NO national id, phone, email,
 * exact address, QR, or invite token. Only the owner can build it (the page
 * enforces ownership), and the avatar is the same active image the passport
 * shows — so changing the profile image changes this card too.
 *
 * Rendering is done on a real <canvas> at the exact export size, so the preview
 * is exactly what downloads.
 */

export interface PassportStoryData {
  firstNameFa: string | null;
  lastNameFa: string | null;
  cityFa: string | null;
  /** Active avatar/photo URL (same source the passport uses), or null. */
  avatarSrc: string | null;
  /** Completed experiences (stamps). */
  experiences: number;
  /** Created plans. */
  plans: number;
  /** Whether the «آماده به کار» stamp is earned. */
  ready: boolean;
  /** Public profile URL for the caption / link sticker. */
  profileUrl: string;
}

type Theme = "light" | "dark";

const W = 1080;
const H = 1920;
const SAFE_TOP = 250;
const SAFE_BOTTOM = 250;
const PAD = 96;

export function PassportStoryCard({ data }: { data: PassportStoryData }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [theme, setTheme] = useState<Theme>("light");
  const [imageLoaded, setImageLoaded] = useState(false);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!data.avatarSrc) {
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
    image.src = data.avatarSrc;
  }, [data.avatarSrc]);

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
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Passport cover band — deep green with a gold rule (brand passport).
    const bandH = Math.round(H * 0.5);
    const grad = ctx.createLinearGradient(0, 0, 0, bandH);
    grad.addColorStop(0, dark ? "#1f3a28" : "#2f5d3a");
    grad.addColorStop(1, dark ? "#16281c" : "#244a2e");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, bandH);

    // Gold hairline under the band.
    ctx.fillStyle = gold;
    ctx.fillRect(0, bandH - 6, W, 6);

    // Brand mark — top-right inside the safe area.
    ctx.save();
    ctx.fillStyle = "rgba(255,253,248,0.14)";
    roundRect(ctx, W - PAD - 300, SAFE_TOP - 40, 300, 92, 46);
    ctx.fill();
    ctx.fillStyle = "#f6f0e6";
    ctx.font = "700 40px Vazirmatn, system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.direction = "rtl";
    ctx.fillText("پلن‌چیه؟", W - PAD - 40, SAFE_TOP + 6);
    ctx.restore();

    // Portrait — the owner's real active avatar/photo, framed like the passport.
    const portraitW = 300;
    const portraitH = 380;
    const px = W - PAD - portraitW;
    const py = SAFE_TOP + 120;
    ctx.save();
    roundRect(ctx, px, py, portraitW, portraitH, 18);
    ctx.clip();
    if (img) {
      const scale = Math.max(portraitW / img.width, portraitH / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, px + (portraitW - dw) / 2, py + (portraitH - dh) / 2, dw, dh);
    } else {
      // Initials fallback — never a fake photo.
      ctx.fillStyle = "#cdd6b9";
      ctx.fillRect(px, py, portraitW, portraitH);
      ctx.fillStyle = "#2f5d3a";
      ctx.font = "700 150px Vazirmatn, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText((data.firstNameFa ?? "پ").slice(0, 1), px + portraitW / 2, py + portraitH / 2);
    }
    ctx.restore();
    // Gold frame around the portrait.
    ctx.strokeStyle = gold;
    ctx.lineWidth = 6;
    roundRect(ctx, px, py, portraitW, portraitH, 18);
    ctx.stroke();

    // «آماده به کار» stamp — blue ink, overlapping the portrait corner.
    if (data.ready) {
      ctx.save();
      ctx.translate(px + 40, py + portraitH - 30);
      ctx.rotate((-0.18 * Math.PI) / 1);
      ctx.strokeStyle = "#3f6fa8";
      ctx.fillStyle = "#3f6fa8";
      ctx.lineWidth = 5;
      roundRect(ctx, -150, -46, 300, 92, 12);
      ctx.stroke();
      ctx.font = "800 46px Vazirmatn, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.direction = "rtl";
      ctx.fillText("آماده به کار", 0, 2);
      ctx.restore();
    }

    // Identity text — left of the portrait, RTL.
    let y = SAFE_TOP + 150;
    ctx.textAlign = "right";
    ctx.direction = "rtl";
    ctx.fillStyle = "#f6f0e6";
    ctx.font = "800 84px Vazirmatn, system-ui, sans-serif";
    const fullName = [data.firstNameFa, data.lastNameFa].filter(Boolean).join(" ") || "مسافر";
    const nameLines = wrapText(ctx, fullName, W - PAD * 2 - portraitW - 40, 2);
    for (const line of nameLines) {
      ctx.fillText(line, px - 50, y);
      y += 100;
    }

    if (data.cityFa) {
      ctx.fillStyle = "#d9c79a";
      ctx.font = "600 46px Vazirmatn, system-ui, sans-serif";
      ctx.fillText(data.cityFa, px - 50, y + 10);
    }

    // Counts — below the band, on the paper.
    const cy = bandH + 130;
    ctx.textAlign = "right";
    ctx.direction = "rtl";
    ctx.fillStyle = ink;
    ctx.font = "800 96px Vazirmatn, system-ui, sans-serif";
    ctx.fillText(String(data.experiences), W - PAD, cy);
    ctx.fillStyle = muted;
    ctx.font = "500 44px Vazirmatn, system-ui, sans-serif";
    ctx.fillText("تجربهٔ تکمیل‌شده", W - PAD, cy + 60);

    ctx.fillStyle = ink;
    ctx.font = "800 96px Vazirmatn, system-ui, sans-serif";
    ctx.fillText(String(data.plans), W - PAD - 420, cy);
    ctx.fillStyle = muted;
    ctx.font = "500 44px Vazirmatn, system-ui, sans-serif";
    ctx.fillText("پلن ساخته‌ام", W - PAD - 420, cy + 60);

    // Tagline near the bottom safe area.
    ctx.fillStyle = ink;
    ctx.font = "600 46px Vazirmatn, system-ui, sans-serif";
    ctx.fillText("گذرنامهٔ تجربه‌های من", W - PAD, H - SAFE_BOTTOM - 40);

    ctx.fillStyle = muted;
    ctx.font = "500 32px Vazirmatn, system-ui, sans-serif";
    ctx.fillText("planchie.com", W - PAD, H - SAFE_BOTTOM + 40);
  }, [img, theme, data]);

  useEffect(() => {
    if (!imageLoaded) return;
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
        setError("ساخت تصویر ممکن نشد؛ دوباره تلاش کن");
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `planchie-passport-${Date.now()}.png`;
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

  async function share() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (typeof navigator !== "undefined" && navigator.canShare) {
      try {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), "image/png"),
        );
        if (blob) {
          const file = new File([blob], "planchie-passport.png", { type: "image/png" });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], title: "گذرنامهٔ تجربه‌های من" });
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
            aria-label="پیش‌نمایش کارت استوری گذرنامه"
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
          این کارت گذرنامهٔ شخصی توست و بلیت ورود نیست. برای انتشار در استوری، تصویر را
          دانلود کن و در اینستاگرام به‌صورت Story منتشر کن.
        </p>
      </div>
    </div>
  );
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
