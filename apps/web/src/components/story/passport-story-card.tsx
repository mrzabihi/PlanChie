"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/**
 * «گذرنامهٔ تجربه‌های من» — a 1080×1920 (9:16) share card for Instagram Story.
 *
 * Renders the owner's OWN passport identity from REAL data only: their active
 * avatar/photo, name, handle, city, membership date, real counts (completed
 * experiences, created plans), and their real recorded experiences (each with
 * its plan's real title + location + date). It is a personal share card, not a
 * ticket: it carries NO national id, phone, email, exact address, QR, or invite
 * token. Only the owner can build it (the page enforces ownership).
 *
 * Rendering happens on a real <canvas> at the exact export size, so the preview
 * is exactly what downloads. Three templates (classic / paper / night) and
 * optional toggles (location, stats, experiences) let the owner shape the card
 * without ever inventing data — a hidden or absent field is simply omitted.
 */

export interface StoryAvatar {
  kind: "image" | "initials" | "none";
  /** Image URL when kind === "image". */
  src?: string;
  /** Background color when kind === "initials". */
  color?: string;
  /** Fallback letter (first letter of the name). */
  letter: string;
}

export interface StoryExperience {
  id: string;
  title: string;
  city: string | null;
  /** Jalali date-only string, e.g. «۱۴۰۵/۰۹/۱۵». */
  date: string;
  /** World seal index: 0 کوه · 1 موسیقی · 2 کافه · 3 کتاب · 4 گالری · 5 طبیعت. */
  icon: number;
}

export interface PassportStoryData {
  firstNameFa: string | null;
  lastNameFa: string | null;
  handle: string | null;
  cityFa: string | null;
  /** Jalali membership date, e.g. «۱۴۰۴/۰۹/۱۵». */
  since: string | null;
  avatar: StoryAvatar;
  /** Completed experiences (real stamps). */
  experiences: number;
  /** Created plans. */
  plans: number;
  /** Whether the «آماده به کار» stamp is earned. */
  ready: boolean;
  /** Real recorded experiences (demo excluded), newest first. */
  experiencesList: StoryExperience[];
  /** Public profile URL for the caption / link sticker. */
  profileUrl: string;
}

type Template = "classic" | "paper" | "night";

const W = 1080;
const H = 1920;
const SAFE_TOP = 250;
const SAFE_BOTTOM = 250;
const PAD = 84;
const COVER_H = 720;
const MAX_ROWS = 4;

const PALETTES: Record<
  Template,
  {
    paper: string;
    coverTop: string;
    coverBottom: string;
    coverInk: string;
    coverMuted: string;
    ink: string;
    muted: string;
    subtle: string;
    gold: string;
    olive: string;
    seal: string;
    rule: string;
    banded: boolean;
  }
> = {
  classic: {
    paper: "#f6f0e6",
    coverTop: "#2f5d3a",
    coverBottom: "#244a2e",
    coverInk: "#f6f0e6",
    coverMuted: "#d9c79a",
    ink: "#1a1a1a",
    muted: "#6b5f4e",
    subtle: "#8a7d6a",
    gold: "#c6a154",
    olive: "#657c63",
    seal: "#3f6fa8",
    rule: "rgba(107,95,78,0.22)",
    banded: true,
  },
  paper: {
    paper: "#f6f0e6",
    coverTop: "#efe7d6",
    coverBottom: "#f6f0e6",
    coverInk: "#1a1a1a",
    coverMuted: "#6b5f4e",
    ink: "#1a1a1a",
    muted: "#6b5f4e",
    subtle: "#8a7d6a",
    gold: "#c6a154",
    olive: "#657c63",
    seal: "#3f6fa8",
    rule: "rgba(107,95,78,0.22)",
    banded: false,
  },
  night: {
    paper: "#141210",
    coverTop: "#1f3a28",
    coverBottom: "#16281c",
    coverInk: "#f6f0e6",
    coverMuted: "#d9c79a",
    ink: "#f6f0e6",
    muted: "#b8ae9c",
    subtle: "#8a7d6a",
    gold: "#c6a154",
    olive: "#8fa88c",
    seal: "#7fa8d8",
    rule: "rgba(198,161,84,0.28)",
    banded: true,
  },
};

const TEMPLATE_LABEL: Record<Template, string> = {
  classic: "کلاسیک",
  paper: "کاغذی",
  night: "شبانه",
};

export function PassportStoryCard({ data }: { data: PassportStoryData }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [template, setTemplate] = useState<Template>("classic");
  const [showLocation, setShowLocation] = useState(true);
  const [showStats, setShowStats] = useState(true);
  const [showExperiences, setShowExperiences] = useState(true);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [imageSettled, setImageSettled] = useState(false);
  const [fontsReady, setFontsReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const hasExperiences = data.experiencesList.length > 0;

  // Load the avatar image (if any) once.
  useEffect(() => {
    if (data.avatar.kind !== "image" || !data.avatar.src) {
      setImg(null);
      setImageSettled(true);
      return;
    }
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      setImg(image);
      setImageSettled(true);
    };
    image.onerror = () => {
      setImg(null);
      setImageSettled(true);
    };
    image.src = data.avatar.src;
  }, [data.avatar.kind, data.avatar.src]);

  // Wait for the brand font so Persian text renders correctly in the export.
  useEffect(() => {
    if (typeof document === "undefined" || !document.fonts) {
      setFontsReady(true);
      return;
    }
    document.fonts.ready.then(() => setFontsReady(true)).catch(() => setFontsReady(true));
  }, []);

  const ready = imageSettled && fontsReady;

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const p = PALETTES[template];
    const fullName =
      [data.firstNameFa, data.lastNameFa].filter(Boolean).join(" ").trim() || "مسافر";

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = p.paper;
    ctx.fillRect(0, 0, W, H);

    // ── Paper grain (subtle, cheap) ──────────────────────────────────────
    drawGrain(ctx, template === "night" ? 0.05 : 0.06);

    // ── Cover band ───────────────────────────────────────────────────────
    if (p.banded) {
      const grad = ctx.createLinearGradient(0, 0, 0, COVER_H);
      grad.addColorStop(0, p.coverTop);
      grad.addColorStop(1, p.coverBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, COVER_H);
      // Gold hairline under the band.
      ctx.fillStyle = p.gold;
      ctx.fillRect(0, COVER_H - 6, W, 6);
      // Inner gold frame on the cover.
      ctx.strokeStyle = "rgba(198,161,84,0.55)";
      ctx.lineWidth = 2;
      ctx.strokeRect(PAD - 24, SAFE_TOP - 40, W - (PAD - 24) * 2, COVER_H - SAFE_TOP + 40 - 40);
    } else {
      // Paper template: a full gold double-frame + a green rule under the header.
      ctx.strokeStyle = p.gold;
      ctx.lineWidth = 3;
      ctx.strokeRect(40, 40, W - 80, H - 80);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(52, 52, W - 104, H - 104);
      ctx.fillStyle = p.olive;
      ctx.fillRect(PAD, COVER_H - 4, W - PAD * 2, 3);
    }

    // ── Corner ornaments (passport feel) ─────────────────────────────────
    drawCorners(
      ctx,
      p.gold,
      template === "paper" ? 40 : PAD - 24,
      template === "paper" ? 40 : SAFE_TOP - 40,
    );

    // ── Brand mark (top-right) ───────────────────────────────────────────
    drawBrandMark(ctx, p, W - PAD, SAFE_TOP + 6);

    // ── Identity block ───────────────────────────────────────────────────
    const portraitW = 300;
    const portraitH = 372;
    const px = W - PAD - portraitW;
    const py = SAFE_TOP + 96;

    // Kicker above the name.
    ctx.save();
    ctx.direction = "rtl";
    ctx.textAlign = "right";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = p.coverMuted;
    ctx.font = "600 34px Bonyan, Vazirmatn, system-ui, sans-serif";
    ctx.fillText("گذرنامهٔ تجربه‌های من", px - 48, py + 6);

    // Name (wrapped, up to 2 lines).
    ctx.fillStyle = p.coverInk;
    ctx.font = "800 78px Bonyan, Vazirmatn, system-ui, sans-serif";
    const nameLines = wrapText(ctx, fullName, px - 48 - PAD, 2);
    let ny = py + 96;
    for (const line of nameLines) {
      ctx.fillText(line, px - 48, ny);
      ny += 88;
    }

    // Handle (Latin, right-aligned).
    if (data.handle) {
      ctx.direction = "ltr";
      ctx.textAlign = "right";
      ctx.fillStyle = p.coverMuted;
      ctx.font = "500 34px Bonyan, Vazirmatn, system-ui, sans-serif";
      ctx.fillText(`@${data.handle}`, px - 48, ny + 4);
      ny += 52;
    }

    // City + membership date (only real values).
    const metaBits: string[] = [];
    if (showLocation && data.cityFa) metaBits.push(data.cityFa);
    if (data.since) metaBits.push(`عضو از ${data.since}`);
    if (metaBits.length > 0) {
      ctx.direction = "rtl";
      ctx.textAlign = "right";
      ctx.fillStyle = p.coverMuted;
      ctx.font = "500 32px Bonyan, Vazirmatn, system-ui, sans-serif";
      ctx.fillText(metaBits.join("  ·  "), px - 48, ny + 6);
    }
    ctx.restore();

    // ── Portrait ─────────────────────────────────────────────────────────
    ctx.save();
    roundRect(ctx, px, py, portraitW, portraitH, 20);
    ctx.clip();
    if (img) {
      const scale = Math.max(portraitW / img.width, portraitH / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, px + (portraitW - dw) / 2, py + (portraitH - dh) / 2, dw, dh);
    } else if (data.avatar.kind === "initials" && data.avatar.color) {
      ctx.fillStyle = data.avatar.color;
      ctx.fillRect(px, py, portraitW, portraitH);
      ctx.fillStyle = "#fffdf8";
      ctx.font = "800 150px Bonyan, Vazirmatn, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.direction = "rtl";
      ctx.fillText(data.avatar.letter, px + portraitW / 2, py + portraitH / 2 + 8);
    } else {
      // Honest fallback — a soft cream field with the initial, never a fake photo.
      ctx.fillStyle = template === "night" ? "#2a2620" : "#e7d8b5";
      ctx.fillRect(px, py, portraitW, portraitH);
      ctx.fillStyle = template === "night" ? "#d9c79a" : "#2f5d3a";
      ctx.font = "800 150px Bonyan, Vazirmatn, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.direction = "rtl";
      ctx.fillText(data.avatar.letter, px + portraitW / 2, py + portraitH / 2 + 8);
    }
    ctx.restore();
    // Gold frame around the portrait.
    ctx.strokeStyle = p.gold;
    ctx.lineWidth = 6;
    roundRect(ctx, px, py, portraitW, portraitH, 20);
    ctx.stroke();

    // ── «آماده به کار» stamp (blue ink, overlapping the portrait corner) ──
    if (data.ready) {
      ctx.save();
      ctx.translate(px + 30, py + portraitH - 24);
      ctx.rotate(-0.16);
      ctx.strokeStyle = p.seal;
      ctx.lineWidth = 5;
      roundRect(ctx, -150, -46, 300, 92, 12);
      ctx.stroke();
      ctx.fillStyle = p.seal;
      ctx.font = "800 44px Bonyan, Vazirmatn, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.direction = "rtl";
      ctx.fillText("آماده به کار", 0, 2);
      ctx.restore();
    }

    // ── Stats ────────────────────────────────────────────────────────────
    let cursorY = COVER_H + 96;
    if (showStats) {
      const stats: Array<{ value: number; label: string }> = [
        { value: data.experiences, label: "تجربهٔ تکمیل‌شده" },
        { value: data.plans, label: "پلن ساخته‌ام" },
      ];
      const colW = (W - PAD * 2) / stats.length;
      stats.forEach((s, i) => {
        const cx = W - PAD - colW * i - colW / 2;
        ctx.save();
        ctx.direction = "rtl";
        ctx.textAlign = "center";
        ctx.fillStyle = p.ink;
        ctx.font = "800 104px Bonyan, Vazirmatn, system-ui, sans-serif";
        ctx.fillText(faNum(s.value), cx, cursorY + 40);
        ctx.fillStyle = p.muted;
        ctx.font = "500 34px Bonyan, Vazirmatn, system-ui, sans-serif";
        ctx.fillText(s.label, cx, cursorY + 96);
        ctx.restore();
      });
      // Vertical divider between the two stats.
      if (stats.length === 2) {
        ctx.strokeStyle = p.rule;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(W / 2, cursorY - 6);
        ctx.lineTo(W / 2, cursorY + 96);
        ctx.stroke();
      }
      cursorY += 150;
    }

    // ── Divider ──────────────────────────────────────────────────────────
    ctx.strokeStyle = p.rule;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(PAD, cursorY);
    ctx.lineTo(W - PAD, cursorY);
    ctx.stroke();
    cursorY += 56;

    // ── Experiences ──────────────────────────────────────────────────────
    if (showExperiences) {
      ctx.save();
      ctx.direction = "rtl";
      ctx.textAlign = "right";
      ctx.fillStyle = p.ink;
      ctx.font = "700 40px Bonyan, Vazirmatn, system-ui, sans-serif";
      ctx.fillText("تجربه‌های منتخب", W - PAD, cursorY);
      ctx.restore();
      cursorY += 40;

      if (hasExperiences) {
        const rows = data.experiencesList.slice(0, MAX_ROWS);
        const rowH = 116;
        rows.forEach((exp, i) => {
          const ry = cursorY + 30 + i * rowH;
          // Seal on the right.
          const sealX = W - PAD - 44;
          const sealY = ry + 40;
          drawSeal(ctx, exp.icon, sealX, sealY, 40, p.olive);
          // Text block to the left of the seal.
          ctx.save();
          ctx.direction = "rtl";
          ctx.textAlign = "right";
          ctx.fillStyle = p.ink;
          ctx.font = "600 38px Bonyan, Vazirmatn, system-ui, sans-serif";
          const titleLines = wrapText(ctx, exp.title, W - PAD * 2 - 120, 1);
          ctx.fillText(titleLines[0] ?? exp.title, sealX - 76, ry + 30);
          const sub = [showLocation ? exp.city : null, exp.date].filter(Boolean).join("  ·  ");
          if (sub) {
            ctx.fillStyle = p.subtle;
            ctx.font = "500 30px Bonyan, Vazirmatn, system-ui, sans-serif";
            ctx.fillText(sub, sealX - 76, ry + 74);
          }
          ctx.restore();
        });
        const shown = rows.length;
        const remaining = data.experiencesList.length - shown;
        if (remaining > 0) {
          ctx.save();
          ctx.direction = "rtl";
          ctx.textAlign = "right";
          ctx.fillStyle = p.muted;
          ctx.font = "500 30px Bonyan, Vazirmatn, system-ui, sans-serif";
          ctx.fillText(
            `و ${faNum(remaining)} تجربهٔ دیگر`,
            W - PAD,
            cursorY + 30 + shown * rowH + 20,
          );
          ctx.restore();
        }
      } else {
        // Honest empty state — no invented experiences.
        ctx.save();
        ctx.direction = "rtl";
        ctx.textAlign = "right";
        ctx.fillStyle = p.muted;
        ctx.font = "500 34px Bonyan, Vazirmatn, system-ui, sans-serif";
        ctx.fillText("هنوز تجربه‌ای ثبت نکرده‌ای، اولین مهر منتظر توست", W - PAD, cursorY + 56);
        ctx.restore();
      }
    }

    // ── Footer ───────────────────────────────────────────────────────────
    const footY = H - SAFE_BOTTOM - 20;
    ctx.strokeStyle = p.rule;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(PAD, footY - 64);
    ctx.lineTo(W - PAD, footY - 64);
    ctx.stroke();

    ctx.save();
    ctx.direction = "rtl";
    ctx.textAlign = "right";
    ctx.fillStyle = p.ink;
    ctx.font = "700 40px Bonyan, Vazirmatn, system-ui, sans-serif";
    ctx.fillText("پلن‌چیه؟", W - PAD, footY);
    ctx.fillStyle = p.muted;
    ctx.font = "500 30px Bonyan, Vazirmatn, system-ui, sans-serif";
    ctx.fillText("از یه کاری کنیم، یه پلن واقعی", W - PAD, footY + 44);
    ctx.restore();

    ctx.save();
    ctx.direction = "ltr";
    ctx.textAlign = "left";
    ctx.fillStyle = p.subtle;
    ctx.font = "500 30px Bonyan, Vazirmatn, system-ui, sans-serif";
    ctx.fillText("planchie.com", PAD, footY + 44);
    ctx.restore();
  }, [img, template, showLocation, showStats, showExperiences, hasExperiences, data]);

  useEffect(() => {
    if (!ready) return;
    draw();
  }, [draw, ready]);

  const toBlob = useCallback(async (): Promise<Blob | null> => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    return new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/png"),
    );
  }, []);

  async function download() {
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const blob = await toBlob();
      if (!blob) {
        setError("ساخت تصویر ممکن نشد؛ دوباره تلاش کن");
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "planchie-passport-story.png";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setDone("تصویر دانلود شد: planchie-passport-story.png");
    } catch {
      setError("ساخت تصویر ممکن نشد؛ دوباره تلاش کن");
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    setError(null);
    setDone(null);
    if (typeof navigator !== "undefined" && navigator.canShare) {
      try {
        const blob = await toBlob();
        if (blob) {
          const file = new File([blob], "planchie-passport-story.png", { type: "image/png" });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              files: [file],
              title: "گذرنامهٔ تجربه‌های من",
              text: "گذرنامهٔ تجربه‌های من در پلن‌چیه",
            });
            setDone("کارت به اشتراک گذاشته شد");
            return;
          }
        }
      } catch {
        // user cancelled or share failed — fall through to download
      }
    }
    await download();
  }

  const templateOptions = useMemo(
    () =>
      (Object.keys(TEMPLATE_LABEL) as Template[]).map((t) => ({ t, label: TEMPLATE_LABEL[t] })),
    [],
  );

  return (
    <div className="story">
      <div className="story__preview">
        <div className="story__frame">
          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            className="story__canvas"
            aria-label="پیش‌نمایش گذرنامهٔ تجربه‌های من"
            role="img"
          />
          {!ready ? (
            <div className="story__skeleton" aria-hidden="true">
              <span className="story__spinner" />
            </div>
          ) : null}
        </div>
        <p className="story__hint">
          اندازهٔ خروجی: ۱۰۸۰×۱۹۲۰ (۹:۱۶) — متن‌ها داخل ناحیهٔ امن اینستاگرام قرار دارند.
        </p>
      </div>

      <div className="story__controls">
        <fieldset className="story__group">
          <legend>قالب کارت</legend>
          <div className="story__segmented" role="group" aria-label="قالب کارت">
            {templateOptions.map(({ t, label }) => (
              <button
                key={t}
                type="button"
                className={template === t ? "is-active" : ""}
                aria-pressed={template === t}
                onClick={() => setTemplate(t)}
              >
                {label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="story__group">
          <legend>نمایش در کارت</legend>
          <label className="story__toggle">
            <input
              type="checkbox"
              checked={showLocation}
              onChange={(e) => setShowLocation(e.target.checked)}
            />
            نمایش شهر و مکان
          </label>
          <label className="story__toggle">
            <input
              type="checkbox"
              checked={showStats}
              onChange={(e) => setShowStats(e.target.checked)}
            />
            نمایش آمار (تجربه‌ها و پلن‌ها)
          </label>
          <label className="story__toggle">
            <input
              type="checkbox"
              checked={showExperiences}
              onChange={(e) => setShowExperiences(e.target.checked)}
            />
            نمایش تجربه‌های منتخب
          </label>
        </fieldset>

        {error ? (
          <p className="story__error" role="alert">
            {error}
          </p>
        ) : null}
        {done ? (
          <p className="story__done" role="status">
            {done}
          </p>
        ) : null}

        <div className="story__actions">
          <button type="button" className="btn" onClick={share} disabled={busy || !ready}>
            {busy ? "در حال آماده‌سازی…" : "اشتراک‌گذاری"}
          </button>
          <button
            type="button"
            className="story__download"
            onClick={download}
            disabled={busy || !ready}
          >
            دانلود تصویر (PNG)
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

// ── Drawing helpers ────────────────────────────────────────────────────────

function faNum(n: number): string {
  return String(n).replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)] ?? d);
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
  const words = text.split(/\s+/).filter(Boolean);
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
  return lines.length > 0 ? lines : [text];
}

/** Subtle paper grain via a small noise tile, pattern-filled once. */
function drawGrain(ctx: CanvasRenderingContext2D, alpha: number) {
  const tile = document.createElement("canvas");
  tile.width = 64;
  tile.height = 64;
  const tctx = tile.getContext("2d");
  if (!tctx) return;
  const imgData = tctx.createImageData(64, 64);
  for (let i = 0; i < imgData.data.length; i += 4) {
    const v = Math.floor(Math.random() * 255);
    imgData.data[i] = v;
    imgData.data[i + 1] = v;
    imgData.data[i + 2] = v;
    imgData.data[i + 3] = 18;
  }
  tctx.putImageData(imgData, 0, 0);
  const pattern = ctx.createPattern(tile, "repeat");
  if (!pattern) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

/** Small gold L-shaped corner ornaments. */
function drawCorners(ctx: CanvasRenderingContext2D, color: string, x: number, y: number) {
  const len = 46;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  const corners: Array<[number, number, number, number]> = [
    [x, y, 1, 1],
    [W - x, y, -1, 1],
    [x, H - y, 1, -1],
    [W - x, H - y, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + sy * len);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + sx * len, cy);
    ctx.stroke();
  }
  ctx.restore();
}

/** Brand mark: a small pin glyph + «پلن‌چیه؟». */
function drawBrandMark(
  ctx: CanvasRenderingContext2D,
  p: (typeof PALETTES)[Template],
  rightX: number,
  topY: number,
) {
  ctx.save();
  ctx.direction = "rtl";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillStyle = p.coverInk;
  ctx.font = "800 40px Bonyan, Vazirmatn, system-ui, sans-serif";
  ctx.fillText("پلن‌چیه؟", rightX, topY);
  // Pin glyph to the left of the wordmark.
  const pinX = rightX - ctx.measureText("پلن‌چیه؟").width - 34;
  ctx.strokeStyle = p.gold;
  ctx.fillStyle = p.gold;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(pinX, topY - 6, 11, Math.PI, 0);
  ctx.lineTo(pinX, topY + 18);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(pinX, topY - 6, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A circular passport seal with a world glyph inside. */
function drawSeal(
  ctx: CanvasRenderingContext2D,
  icon: number,
  cx: number,
  cy: number,
  r: number,
  color: string,
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 7, 0, Math.PI * 2);
  ctx.stroke();
  drawWorldGlyph(ctx, icon, cx, cy, r * 0.92, color);
  ctx.restore();
}

/** Simple, consistent line glyphs for the six world seals. */
function drawWorldGlyph(
  ctx: CanvasRenderingContext2D,
  icon: number,
  cx: number,
  cy: number,
  s: number,
  color: string,
) {
  const h = s / 2;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(2, s * 0.09);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  switch (icon) {
    case 0: // mountain
      ctx.beginPath();
      ctx.moveTo(cx - h, cy + h * 0.7);
      ctx.lineTo(cx - h * 0.2, cy - h * 0.5);
      ctx.lineTo(cx + h * 0.15, cy + h * 0.05);
      ctx.lineTo(cx + h * 0.45, cy - h * 0.3);
      ctx.lineTo(cx + h, cy + h * 0.7);
      ctx.stroke();
      break;
    case 1: // music note
      ctx.beginPath();
      ctx.arc(cx - h * 0.3, cy + h * 0.45, h * 0.32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - h * 0.3 + h * 0.32, cy + h * 0.45);
      ctx.lineTo(cx - h * 0.3 + h * 0.32, cy - h * 0.6);
      ctx.lineTo(cx + h * 0.6, cy - h * 0.75);
      ctx.stroke();
      break;
    case 2: // cup
      ctx.beginPath();
      ctx.moveTo(cx - h * 0.6, cy - h * 0.3);
      ctx.lineTo(cx + h * 0.3, cy - h * 0.3);
      ctx.lineTo(cx + h * 0.15, cy + h * 0.5);
      ctx.lineTo(cx - h * 0.45, cy + h * 0.5);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + h * 0.45, cy + h * 0.05, h * 0.28, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      break;
    case 3: // open book
      ctx.beginPath();
      ctx.moveTo(cx, cy - h * 0.5);
      ctx.quadraticCurveTo(cx - h * 0.5, cy - h * 0.7, cx - h * 0.7, cy - h * 0.4);
      ctx.lineTo(cx - h * 0.7, cy + h * 0.5);
      ctx.quadraticCurveTo(cx - h * 0.4, cy + h * 0.3, cx, cy + h * 0.55);
      ctx.quadraticCurveTo(cx + h * 0.4, cy + h * 0.3, cx + h * 0.7, cy + h * 0.5);
      ctx.lineTo(cx + h * 0.7, cy - h * 0.4);
      ctx.quadraticCurveTo(cx + h * 0.5, cy - h * 0.7, cx, cy - h * 0.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, cy - h * 0.5);
      ctx.lineTo(cx, cy + h * 0.55);
      ctx.stroke();
      break;
    case 4: // gallery frame
      ctx.strokeRect(cx - h * 0.6, cy - h * 0.6, h * 1.2, h * 1.2);
      ctx.beginPath();
      ctx.moveTo(cx - h * 0.45, cy + h * 0.35);
      ctx.lineTo(cx - h * 0.1, cy - h * 0.05);
      ctx.lineTo(cx + h * 0.15, cy + h * 0.2);
      ctx.lineTo(cx + h * 0.4, cy - h * 0.1);
      ctx.lineTo(cx + h * 0.55, cy + h * 0.35);
      ctx.stroke();
      break;
    default: // leaf
      ctx.beginPath();
      ctx.moveTo(cx - h * 0.6, cy + h * 0.6);
      ctx.quadraticCurveTo(cx - h * 0.6, cy - h * 0.6, cx + h * 0.6, cy - h * 0.6);
      ctx.quadraticCurveTo(cx + h * 0.6, cy + h * 0.6, cx - h * 0.6, cy + h * 0.6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - h * 0.6, cy + h * 0.6);
      ctx.lineTo(cx + h * 0.3, cy - h * 0.3);
      ctx.stroke();
  }
  ctx.restore();
}
