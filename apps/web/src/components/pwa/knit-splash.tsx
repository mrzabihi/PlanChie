"use client";

import { useEffect, useRef, useState } from "react";
import {
  createKnitRenderer,
  KNIT_DURATION_MS,
  KNIT_IMAGE_SRC,
  type KnitRenderer,
} from "./knit-animation";

/**
 * Knitted-pin splash (Splash V2) — replaces the old mascot splash in every
 * entry point that used it. The *decision* (show/skip) is made inline in
 * `splash-script.tsx` before first paint and handed here as
 * `window.__pcSplash`. This component only renders the overlay and owns the
 * lifecycle:
 *
 *   bypass → preparing → playing → handingOff → disposed
 *
 * - 5000 ms animation from the first real rAF frame; emergency cap 5500 ms
 *   from controller start; fade 200 ms at hand-off.
 * - No text, no logo, no progress bar, no sound, no dismiss/replay listeners.
 * - Reduced motion mid-run → finish immediately; hidden tab → deadline is
 *   honoured on return (never restarts from scratch).
 */

const EMERGENCY_CAP_MS = 5500;
const FADE_MS = 200;

type FinishReason =
  | "normal"
  | "asset-error"
  | "context-missing"
  | "reduced-motion"
  | "timeout";

type SplashIntent = { show?: boolean };

export function KnitSplash() {
  const [show, setShow] = useState(false);
  const [fading, setFading] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  // Decide once, before the animation effect, from the inline script's intent.
  useEffect(() => {
    const intent = (window as unknown as { __pcSplash?: SplashIntent }).__pcSplash;
    if (intent?.show) setShow(true);
  }, []);

  useEffect(() => {
    if (!show) return;
    const canvas = canvasRef.current;
    const root = rootRef.current;
    if (!canvas || !root) return;

    const startNow = performance.now();
    let disposed = false;
    let finished = false;
    let renderer: KnitRenderer | null = null;
    let rafId = 0;
    let capTimer = 0;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");

    const setState = (state: string) => {
      root.dataset.state = state;
    };

    const restoreInert = applyInert(root);
    setState("preparing");

    const finishOnce = (reason: FinishReason) => {
      if (finished) return;
      finished = true;
      setState("handingOff");
      root.dataset.reason = reason;
      root.dataset.elapsedMs = String(Math.round(performance.now() - startNow));
      if (rafId) cancelAnimationFrame(rafId);
      if (capTimer) clearTimeout(capTimer);

      // Backward-compatible event — the reference emits it on normal end (with
      // `detail.duration`) and on image error (no detail).
      if (reason === "normal") {
        window.dispatchEvent(
          new CustomEvent("planchie:splash-complete", { detail: { duration: KNIT_DURATION_MS } }),
        );
      } else if (reason === "asset-error") {
        window.dispatchEvent(new CustomEvent("planchie:splash-complete"));
      }

      setFading(true);
      window.setTimeout(() => {
        if (disposed) return;
        setState("disposed");
        setShow(false);
      }, FADE_MS);
    };

    const onResize = () => {
      if (renderer) renderer.size();
    };
    const onReduceChange = () => {
      if (media.matches) finishOnce("reduced-motion");
    };

    // Install end-listener + emergency cap BEFORE decode/play.
    window.addEventListener("resize", onResize);
    if (typeof media.addEventListener === "function") {
      media.addEventListener("change", onReduceChange);
    } else if (typeof (media as unknown as { addListener?: (f: () => void) => void }).addListener === "function") {
      (media as unknown as { addListener: (f: () => void) => void }).addListener(onReduceChange);
    }

    capTimer = window.setTimeout(() => finishOnce("timeout"), EMERGENCY_CAP_MS);

    const startLoop = () => {
      if (disposed || finished) return;
      setState("playing");
      let first: number | null = null;
      const tick = (stamp: number) => {
        if (disposed || finished) return;
        if (first === null) {
          // Late entry (e.g. background-tab load): honour the real deadline.
          if (performance.now() - startNow > EMERGENCY_CAP_MS) {
            finishOnce("timeout");
            return;
          }
          first = stamp;
        }
        const ms = media.matches
          ? KNIT_DURATION_MS
          : Math.min(KNIT_DURATION_MS, stamp - first);
        if (renderer) renderer.draw(ms);
        if (ms < KNIT_DURATION_MS) {
          rafId = requestAnimationFrame(tick);
        } else {
          finishOnce("normal");
        }
      };
      rafId = requestAnimationFrame(tick);
    };

    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      if (disposed || finished) return;
      try {
        renderer = createKnitRenderer(canvas);
        renderer.prepareYarn(img);
        renderer.size();
        startLoop();
      } catch {
        finishOnce("context-missing");
      }
    };
    img.onerror = () => finishOnce("asset-error");
    img.src = KNIT_IMAGE_SRC;

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (capTimer) clearTimeout(capTimer);
      window.removeEventListener("resize", onResize);
      if (typeof media.removeEventListener === "function") {
        media.removeEventListener("change", onReduceChange);
      }
      restoreInert();
      setState("disposed");
    };
  }, [show]);

  if (!show) return null;

  return (
    <div
      ref={rootRef}
      className={`knit-splash${fading ? " knit-splash--out" : ""}`}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="knit-splash__canvas" />
      <span className="sr-only" role="status">
        در حال آماده‌سازی پلن‌چیه؟
      </span>
    </div>
  );
}

/** Temporarily mark every sibling of the overlay `inert` (if supported). */
function applyInert(root: HTMLElement): () => void {
  const parent = root.parentElement;
  if (!parent) return () => {};
  const touched: HTMLElement[] = [];
  for (const el of Array.from(parent.children)) {
    if (el === root || !(el instanceof HTMLElement)) continue;
    if ("inert" in el && !el.inert) {
      el.inert = true;
      touched.push(el);
    }
  }
  return () => {
    for (const el of touched) el.inert = false;
  };
}
