"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

/**
 * Interactive world scene for the value-proposition section.
 *
 * Layers (docs/design/illustration-asset-map.md):
 * - Base: no3/09-recommender-interest-connections.webp — people around a
 *   connected world (transparent, floats over the section background).
 * - Mascot: brand/splash-mascot.webp — the living pin.
 * - Avatars: 3 brand avatars that gather when "همراهان" is active.
 * - SVG overlays: golden route, clock ring, pins, coins — drawn as code so
 *   each reacts to its feature without extra image requests.
 *
 * Interaction model:
 * - `active` feature (time | place | people | budget) comes from the parent
 *   (hover/focus on desktop, tap on mobile) and drives which overlay animates.
 * - Pointer parallax: only when (pointer:fine) + (hover:hover) +
 *   prefers-reduced-motion:no-preference. Layers move at different depths
 *   via CSS variables set in a rAF loop — no React state per frame.
 * - Everything degrades to a static, fully-visible scene without JS/motion.
 */

export type ValueFeature = "time" | "place" | "people" | "budget";

const AVATARS = [
  { src: "/brand/avatars/02-joyful-woman.webp", alt: "" },
  { src: "/brand/avatars/03-confident-woman-p-beanie.webp", alt: "" },
  { src: "/brand/avatars/06-kind-older-man.webp", alt: "" },
];

export function ValueScene({ active }: { active: ValueFeature | null }) {
  const sceneRef = useRef<HTMLDivElement>(null);
  const [parallaxOn, setParallaxOn] = useState(false);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    const fine = window.matchMedia("(pointer: fine), (hover: hover)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches || !fine.matches) return;
    setParallaxOn(true);

    let raf = 0;
    let tx = 0, ty = 0, cx = 0, cy = 0;

    const onMove = (e: PointerEvent) => {
      const r = scene.getBoundingClientRect();
      // normalized -1..1 relative to scene center
      tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
    };
    const onLeave = () => { tx = 0; ty = 0; };

    const tick = () => {
      // damping toward target
      cx += (tx - cx) * 0.08;
      cy += (ty - cy) * 0.08;
      scene.style.setProperty("--px", cx.toFixed(4));
      scene.style.setProperty("--py", cy.toFixed(4));
      raf = requestAnimationFrame(tick);
    };

    scene.addEventListener("pointermove", onMove);
    scene.addEventListener("pointerleave", onLeave);
    raf = requestAnimationFrame(tick);
    return () => {
      scene.removeEventListener("pointermove", onMove);
      scene.removeEventListener("pointerleave", onLeave);
      cancelAnimationFrame(raf);
      setParallaxOn(false);
    };
  }, []);

  return (
    <div
      ref={sceneRef}
      className={`vscene${parallaxOn ? " vscene--parallax" : ""}`}
      data-active={active ?? "none"}
      aria-hidden="true"
    >
      {/* ambient glow */}
      <span className="vscene__glow" />

      {/* base: connected world + people (deepest layer) */}
      <span className="vscene__layer vscene__layer--base">
        <Image
          src="/brand/no3/09-recommender-interest-connections.webp"
          alt=""
          width={1536}
          height={1024}
          sizes="(max-width: 900px) 92vw, 560px"
          loading="lazy"
          decoding="async"
        />
      </span>

      {/* golden route — draws when place is active */}
      <svg className="vscene__layer vscene__layer--route" viewBox="0 0 100 100" preserveAspectRatio="none">
        <path
          className="vscene__route-path"
          d="M18 62 C 34 30, 62 26, 82 44"
          pathLength={1}
          fill="none"
        />
        <circle className="vscene__pin vscene__pin--a" cx="18" cy="62" r="2.6" />
        <circle className="vscene__pin vscene__pin--b" cx="82" cy="44" r="2.6" />
        <circle className="vscene__spark" r="1.6">
          <animateMotion
            dur="2.6s"
            repeatCount="indefinite"
            path="M18 62 C 34 30, 62 26, 82 44"
          />
        </circle>
      </svg>

      {/* clock ring — rotates when time is active */}
      <span className="vscene__layer vscene__layer--clock">
        <svg viewBox="0 0 48 48">
          <circle cx="24" cy="24" r="20" className="vscene__clock-face" />
          <line x1="24" y1="24" x2="24" y2="10" className="vscene__clock-hand vscene__clock-hand--h" />
          <line x1="24" y1="24" x2="34" y2="27" className="vscene__clock-hand vscene__clock-hand--m" />
          <circle cx="24" cy="24" r="2" className="vscene__clock-dot" />
        </svg>
      </span>

      {/* mascot */}
      <span className="vscene__layer vscene__layer--mascot">
        <Image
          src="/brand/splash-mascot.webp"
          alt=""
          width={447}
          height={632}
          sizes="120px"
          loading="lazy"
          decoding="async"
        />
      </span>

      {/* avatars — gather when people is active */}
      <span className="vscene__layer vscene__layer--people">
        {AVATARS.map((a, i) => (
          <span key={a.src} className={`vscene__avatar vscene__avatar--${i + 1}`}>
            <Image src={a.src} alt="" width={96} height={96} sizes="44px" loading="lazy" decoding="async" />
          </span>
        ))}
      </span>

      {/* coins — split when budget is active */}
      <span className="vscene__layer vscene__layer--coins">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={`vscene__coin vscene__coin--${i + 1}`} />
        ))}
      </span>
    </div>
  );
}
