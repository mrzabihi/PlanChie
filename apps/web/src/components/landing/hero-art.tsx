"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

/**
 * Hero artwork: the "idea → plan → meet" clay story, floating un-framed over a
 * soft ambient glow. The PNG is fully transparent, so it reads as a scene in
 * space rather than a picture in a box — the editorial treatment the brief asks
 * for. Tracks scroll progress (`--p`) and a gentle desktop-only pointer parallax
 * (`--mx`/`--my`). Nothing here is required to read the page.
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
    <div className="lp-hero__art" ref={ref}>
      <div className="lp-hero__glow" aria-hidden="true" />
      <div className="lp-hero__float">
        <Image
          src="/brand/story/hero-idea-to-real-plan.png"
          alt="کاراکتر پلن چیه؟ در سه قدم: کشف یک ایده، ساختن پلن، و دور هم جمع شدن"
          width={1774}
          height={887}
          priority
          sizes="(max-width: 900px) 94vw, 680px"
          className="lp-hero__scene"
        />
      </div>

      <span className="lp-hero__chip lp-hero__chip--a">
        <span className="dot" aria-hidden="true" /> یک ایده
      </span>
      <span className="lp-hero__chip lp-hero__chip--b">
        <span className="dot" aria-hidden="true" /> آدم‌های هم‌علاقه
      </span>
    </div>
  );
}
