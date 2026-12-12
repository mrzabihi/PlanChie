"use client";

import { useEffect, useRef } from "react";

/**
 * Opt-in GSAP hook (redesign epic Phase 3).
 *
 * The shared `MotionProvider` owns the single Lenis instance and registers
 * ScrollTrigger once. This hook lets a component build a scoped animation
 * without importing GSAP at module scope (keeps it out of the initial bundle)
 * and without leaking a ScrollTrigger on unmount.
 *
 * Usage:
 *   const ref = useGsap(({ gsap, ScrollTrigger, el }) => {
 *     gsap.from(el.querySelectorAll(".card"), { y: 24, opacity: 0, stagger: 0.08 });
 *   });
 *   return <section ref={ref}>…</section>;
 *
 * The callback runs once after mount. If the user prefers reduced motion, the
 * callback is skipped entirely (the element stays in its natural, visible
 * state) — never animate against an accessibility preference.
 */
export function useGsap<T extends HTMLElement = HTMLDivElement>(
  build: (ctx: {
    gsap: typeof import("gsap").gsap;
    ScrollTrigger: typeof import("gsap/ScrollTrigger").ScrollTrigger;
    el: T;
  }) => void | (() => void),
  deps: React.DependencyList = [],
) {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let cancelled = false;
    let teardown: (() => void) | undefined;

    void (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger);

      // Scope every selector inside this element so two components never
      // animate each other's nodes.
      const ctx = gsap.context(() => {
        teardown = build({ gsap, ScrollTrigger, el }) ?? undefined;
      }, el);

      return () => ctx.revert();
    })();

    return () => {
      cancelled = true;
      teardown?.();
    };
  }, deps);

  return ref;
}
