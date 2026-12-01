"use client";

import { useEffect, useRef } from "react";

/**
 * Cinematic scroll primitives for the landing.
 *
 * Design rules (non-negotiable):
 * - NEVER hijack native scroll. No preventDefault, no wheel interception.
 *   We only *read* scroll position and write a CSS custom property (`--p`).
 * - Motion is transform/opacity only (GPU-friendly), lighter on mobile.
 * - `prefers-reduced-motion` → freeze at a calm mid value, no listeners.
 */

function prefersReduced(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

type ProgressMode = "through" | "pin";

/**
 * Writes `--p` (0..1) on the element as it moves through the viewport.
 * - "through": 0 when the element's top enters the bottom, 1 when its bottom
 *   leaves the top. Good for parallax layers on normal sections.
 * - "pin": 0 when the (tall) section's top reaches the top of the viewport,
 *   1 when its bottom reaches the bottom. Good for sticky scenes.
 */
function useProgressVar<T extends HTMLElement>(mode: ProgressMode) {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (prefersReduced()) {
      el.style.setProperty("--p", "0.5");
      el.classList.add("is-static");
      return;
    }

    let raf = 0;
    const update = () => {
      raf = 0;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      let p: number;
      if (mode === "pin") {
        const scrollable = rect.height - vh;
        p = scrollable > 0 ? -rect.top / scrollable : 0;
      } else {
        const total = rect.height + vh;
        p = (vh - rect.top) / total;
      }
      p = Math.min(1, Math.max(0, p));
      el.style.setProperty("--p", p.toFixed(4));
    };

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [mode]);

  return ref;
}

/** A normal narrative section with a `--p` progress variable for parallax. */
export function Scene({
  id,
  className = "",
  labelledBy,
  children,
}: {
  id?: string;
  className?: string;
  labelledBy?: string;
  children: React.ReactNode;
}) {
  const ref = useProgressVar<HTMLElement>("through");
  return (
    <section
      ref={ref}
      id={id}
      aria-labelledby={labelledBy}
      className={`lp-scene ${className}`.trim()}
    >
      {children}
    </section>
  );
}

/** A tall, pinned "camera" scene. The inner sticky viewport is driven by `--p`. */
export function Journey({
  id,
  labelledBy,
  children,
}: {
  id?: string;
  labelledBy?: string;
  children: React.ReactNode;
}) {
  const ref = useProgressVar<HTMLElement>("pin");
  return (
    <section ref={ref} id={id} aria-labelledby={labelledBy} className="lp-journey">
      {children}
    </section>
  );
}

/** Fixed vertical progress rail (desktop). Fills with total page progress. */
export function ScrollRail() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReduced()) return;

    let raf = 0;
    const update = () => {
      raf = 0;
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const p = max > 0 ? window.scrollY / max : 0;
      el.style.setProperty("--sp", Math.min(1, Math.max(0, p)).toFixed(4));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={ref} className="lp-rail" aria-hidden="true">
      <span className="lp-rail__fill" />
    </div>
  );
}

/**
 * Subtle pointer parallax for the hero art (desktop, fine pointer only).
 * Content never depends on it — it only nudges depth. Disabled for
 * reduced-motion and touch.
 */
export function usePointerParallax<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReduced()) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;

    let raf = 0;
    let tx = 0;
    let ty = 0;
    const apply = () => {
      raf = 0;
      el.style.setProperty("--mx", tx.toFixed(3));
      el.style.setProperty("--my", ty.toFixed(3));
    };
    const onMove = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      tx = (e.clientX - rect.left) / rect.width - 0.5;
      ty = (e.clientY - rect.top) / rect.height - 0.5;
      if (!raf) raf = requestAnimationFrame(apply);
    };
    const onLeave = () => {
      tx = 0;
      ty = 0;
      if (!raf) raf = requestAnimationFrame(apply);
    };

    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return ref;
}
