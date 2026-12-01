"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { HeroPath } from "./art";

/**
 * Hero artwork: the living Amber Path + the official Chiyo character + floating
 * glass chips. Tracks its own scroll progress (`--p`) to draw the path, and adds
 * a subtle desktop-only pointer parallax. Content is fully readable without it.
 * The three card images are NOT used here.
 */
export function HeroArt() {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(pointer: fine)").matches;

    if (reduced) {
      el.style.setProperty("--p", "1");
      return;
    }

    let raf = 0;
    const update = () => {
      raf = 0;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const p = Math.min(1, Math.max(0, (vh - rect.top) / (rect.height + vh)));
      el.style.setProperty("--p", p.toFixed(4));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    let tx = 0;
    let ty = 0;
    const applyPointer = () => {
      el.style.setProperty("--mx", tx.toFixed(3));
      el.style.setProperty("--my", ty.toFixed(3));
    };
    const onMove = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      tx = (e.clientX - rect.left) / rect.width - 0.5;
      ty = (e.clientY - rect.top) / rect.height - 0.5;
      applyPointer();
    };
    const onLeave = () => {
      tx = 0;
      ty = 0;
      applyPointer();
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    if (fine) {
      el.addEventListener("pointermove", onMove);
      el.addEventListener("pointerleave", onLeave);
    }
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className="lp-hero__art" ref={ref} aria-hidden="true">
      <HeroPath className="lp-hero__path" />

      <span className="lp-hero__chip lp-hero__chip--a">
        <span className="dot" /> یک ایده
      </span>
      <span className="lp-hero__chip lp-hero__chip--b">
        <span className="dot" /> آدم‌های هم‌علاقه
      </span>
      <span className="lp-hero__chip lp-hero__chip--c">
        <span className="dot" /> یک پلن واقعی
      </span>

      <div className="lp-hero__chiyo">
        <Image
          src="/brand/logo-mark.png"
          alt=""
          width={148}
          height={238}
          priority
          sizes="(max-width: 900px) 40vw, 200px"
        />
      </div>
    </div>
  );
}
