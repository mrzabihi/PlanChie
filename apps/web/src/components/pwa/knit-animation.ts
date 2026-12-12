/**
 * Knitted-pin splash engine — faithful port of the V2 canvas animation
 * (`Visual Identity/Assets/Splash Page/PlanChie-Knit-V2.html`).
 *
 * Pure drawing math + a renderer. No React, no timers: the caller (the splash
 * controller) drives `size()`, `prepareYarn()`, and `draw(ms)`. Keeping this
 * dependency-free lets the math be unit-tested without a DOM/canvas.
 */

export const KNIT_IMAGE_SRC = "/brand/splash/knit-v2-bc246b38054b.webp";
export const KNIT_DURATION_MS = 5000;

export const cap = (x: number): number => Math.max(0, Math.min(1, x));
/** Smoothstep (the "S-curve" the reference uses for alpha + easing). */
export const smoothstep = (t: number): number => {
  const c = cap(t);
  return c * c * (3 - 2 * c);
};
/** Ease `t` over the window [a, b]. */
export const ease = (t: number, a: number, b: number): number =>
  smoothstep((t - a) / (b - a));

/** Character side-length formula (spec §6): min(width×0.68, height×0.412, 365). */
export function characterSize(width: number, height: number): number {
  return Math.min(width * 0.68, height * 0.412, 365);
}

/** device-pixel-ratio for the canvas: min(2.5, dpr, 2600 / max(w,h)). */
export function canvasDpr(width: number, height: number): number {
  const dpr =
    typeof devicePixelRatio === "number" && devicePixelRatio > 0 ? devicePixelRatio : 1;
  return Math.min(2.5, dpr, 2600 / Math.max(width, height));
}

export interface KnitRenderer {
  size(): void;
  draw(ms: number): void;
  prepareYarn(img: HTMLImageElement): void;
}

const PI = Math.PI;

export function createKnitRenderer(canvas: HTMLCanvasElement): KnitRenderer {
  const ctx = require2d(canvas, "knit-splash: 2d context unavailable");

  // Offscreen layers (800×800) shared across frames.
  const yarn = document.createElement("canvas");
  yarn.width = yarn.height = 800;
  const yarnCtx = require2d(yarn, "knit-splash: yarn context unavailable");

  const layer = document.createElement("canvas");
  layer.width = layer.height = 800;
  const layerCtx = require2d(layer, "knit-splash: layer context unavailable");

  let W = 0;
  let H = 0;
  let u = 0;
  let cy = 0;
  let now = 0;
  let ready = false;

  function size(): void {
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    const dpr = canvasDpr(W, H);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    u = characterSize(W, H);
    cy = H * 0.5 - u * 0.012;
    if (ready) draw(now);
  }

  function prepareYarn(img: HTMLImageElement): void {
    yarnCtx.drawImage(img, 0, 0, 800, 800);
    const m = yarnCtx.getImageData(0, 0, 800, 800);
    const d = m.data;
    for (let i = 3; i < d.length; i += 4) {
      const a = d[i]!;
      d[i] = 255 * smoothstep((a - 108) / 135);
    }
    yarnCtx.putImageData(m, 0, 0);
    ready = true;
  }

  function strand(
    path: Path2D,
    color: string,
    hi: string,
    width: number,
  ): void {
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(path);
    ctx.save();
    ctx.translate(0, -width * 0.21);
    ctx.strokeStyle = hi;
    ctx.lineWidth = width * 0.43;
    ctx.stroke(path);
    ctx.setLineDash([width * 0.3, width * 0.65]);
    ctx.strokeStyle = "#fff4c477";
    ctx.lineWidth = width * 0.75;
    ctx.stroke(path);
    ctx.restore();
  }

  function draw(ms: number): void {
    now = ms;
    const t = ms / 1000;
    const p = ease(t, 0.59, 3.55);
    const join = ease(t, 0, 0.65);
    const pull = ease(t, 2.76, 3.18);

    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W / 2, cy);
    ctx.scale(u / 800, u / 800);

    const L = (W * 400) / u;
    const hop = Math.sin(PI * ease(t, 3.46, 4.29));
    const y = 9 - 42 * hop - 9 * ease(t, 4.12, 4.92);

    // ground shadow
    ctx.save();
    ctx.translate(-8, 382);
    ctx.scale(1, 0.138);
    const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 163);
    shadow.addColorStop(0, "#76421545");
    shadow.addColorStop(1, "#9c692800");
    ctx.globalAlpha = (0.4 + 0.6 * p) * (0.95 - 0.4 * hop);
    ctx.fillStyle = shadow;
    ctx.fillRect(-165, -165, 330, 330);
    ctx.restore();

    ctx.translate(0, y);
    ctx.rotate(-0.096 * hop + 0.025 * Math.sin(PI * ease(t, 4.29, 4.87)));

    const tip = 344 - 750 * p;
    const front = (x: number) =>
      tip + Math.abs(x) * 0.115 + 15 * Math.sin(x * 0.015 + t * 6) + 8 * Math.cos(x * 0.034 - t * 8);
    const radius = Math.min(
      245,
      10 + 475 * p,
      Math.sqrt(Math.max(0, 1 - (Math.max(0, p - 0.58) / 0.36) ** 2)) * 231,
    );

    // yarn threads meeting at the centre
    if (t < 3.57) {
      for (const s of [-1, 1]) {
        let x = s * ((1 - join) * (L + 30) + join * radius * (0.74 + 0.22 * Math.sin(t * 9 + s)));
        const end = front(x);
        x += 45 * ease(t, 2.53, 3.17);
        const a = s * lerp(L + 60, 0, pull);
        const b = s * lerp(lerp(L + 155, Math.min(L * 0.61, 585), join), 0, pull);
        const amp = 1 - pull;
        const c = lerp(86, -56, p);
        const path = new Path2D();
        path.moveTo(a, c + s * 90);
        path.bezierCurveTo(a * 0.77, c + amp * 200, b + 100 * s, end - amp * 245, b, end - amp * 70);
        path.bezierCurveTo(
          b - s * 92 * amp,
          end + amp * 94,
          b + s * 110 * amp,
          end + amp * 82,
          b + s * 41 * amp,
          end - amp * 10,
        );
        path.bezierCurveTo(
          b - s * 55 * amp,
          end - amp * 128,
          x + 115 * s * amp,
          end - amp * 94,
          x,
          end + 8,
        );
        ctx.save();
        ctx.globalAlpha = (1 - pull) * ease(t, 0, 0.23);
        strand(
          path,
          s < 0 ? "#bf731f" : "#ceaa76",
          s < 0 ? "#ffca5c" : "#ffebc3",
          10,
        );
        ctx.restore();
      }
    }

    // knitting body forming
    if (p > 0 && p < 1) {
      layerCtx.clearRect(0, 0, 800, 800);
      layerCtx.save();
      layerCtx.translate(400, 400);
      layerCtx.fillStyle = "#fff";
      layerCtx.beginPath();
      layerCtx.moveTo(-400, 400);
      for (let x = -400; x <= 400; x += 8) layerCtx.lineTo(x, front(x) + 23);
      layerCtx.lineTo(400, 400);
      layerCtx.fill();
      for (let j = -24; j <= 24; j++) {
        const x = j * 17 - 4;
        const f = front(x);
        const row = Math.floor((380 - f) / 24);
        for (let r = row - 1; r <= row + 2; r++) {
          const h = 380 - r * 24;
          const k = cap((h - f + 32) / 44);
          if (!k) continue;
          layerCtx.save();
          layerCtx.translate(x, h);
          layerCtx.scale(k, k);
          layerCtx.strokeStyle = "#fff";
          layerCtx.lineWidth = 14;
          layerCtx.lineCap = "round";
          layerCtx.beginPath();
          layerCtx.moveTo(-13, -16);
          layerCtx.quadraticCurveTo(-10, -3, 0, 7);
          layerCtx.quadraticCurveTo(12, -2, 13, -16);
          layerCtx.stroke();
          layerCtx.restore();
        }
      }
      layerCtx.globalCompositeOperation = "source-in";
      layerCtx.drawImage(yarn, -400, -400, 800, 800);
      layerCtx.restore();
      ctx.drawImage(layer, -400, -400);
    } else if (p >= 1) {
      ctx.drawImage(yarn, -400, -400, 800, 800);
    }

    // stitches
    if (t < 3.57) {
      for (let j = -15; j <= 15; j++) {
        const x = j * 17 + 3 + 45 * ease(t, 2.53, 3.17);
        const k = ease(t, 0.55, 0.75) * (1 - pull) * cap((radius - Math.abs(x) + 16) / 23);
        if (k < 0.01) continue;
        const h = front(x);
        ctx.save();
        ctx.translate(x, h);
        ctx.scale(k * 0.71, k * 0.78);
        ctx.globalAlpha = k;
        const stitch = new Path2D();
        stitch.moveTo(-11, 12);
        stitch.bezierCurveTo(-24, -22, 0, -32, 0, -12);
        stitch.bezierCurveTo(0, 0, -12, 2, 0, 16);
        stitch.quadraticCurveTo(6, 12, 14, -7);
        strand(stitch, p > 0.58 ? "#ab6830" : "#c69260", p > 0.58 ? "#f9ce91" : "#ffe8c4", 10);
        ctx.restore();
      }
    }

    // emphasis rays
    for (let j = 0; j < 3; j++) {
      const k = ease(t, 3.62 + j * 0.065, 3.91 + j * 0.065);
      const q = 1 - ease(t, 4.23, 4.85);
      ctx.save();
      ctx.translate(184, -265);
      ctx.rotate(0.31 + j * 0.476);
      ctx.scale(k * q, k * q);
      ctx.globalAlpha = q;
      const ray = new Path2D();
      ray.moveTo(0, -62);
      ray.lineTo(0, -(j === 1 ? 132 : 108));
      strand(ray, "#d78123", "#ffbc4a", 18);
      ctx.restore();
    }

    ctx.restore();
  }

  return { size, draw, prepareYarn };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function require2d(
  canvas: HTMLCanvasElement,
  message: string,
): CanvasRenderingContext2D {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error(message);
  return ctx;
}
