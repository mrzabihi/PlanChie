"use client";

import { useEffect } from "react";
import { useMotionPreference } from "./motion-preference-provider";

/**
 * Shared motion infrastructure (redesign epic Phase 3).
 *
 * ONE place owns the two global motion primitives so pages never each spin up
 * their own instance:
 *
 *   • Lenis — smooth scrolling, a single instance for the whole document.
 *   • GSAP + ScrollTrigger — registered exactly once, driven by Lenis' RAF so
 *     scroll-linked animations stay in sync with the smoothed scroll position.
 *
 * Guards (non-negotiable #13 — accessibility + weak network first):
 *   • `prefers-reduced-motion: reduce` → no Lenis, no ScrollTrigger; native
 *     scrolling and CSS-only motion remain.
 *   • Touch / coarse pointers → no Lenis (native momentum is better on mobile).
 *   • `saveData` → no Lenis.
 *
 * Cleanup is total: the RAF loop, the Lenis instance, and the ScrollTrigger
 * ticker listener are all torn down on unmount so HMR and route changes never
 * leak a second scroller.
 */
export function MotionProvider() {
  const { resolved } = useMotionPreference();
  useEffect(() => {
    // ST06: the resolved preference (user choice or OS) is applied to
    // <html data-motion> before first paint; reduced motion disables Lenis
    // and ScrollTrigger entirely.
    const prefersReduced = resolved === "reduce";
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    // navigator.connection is non-standard; read defensively.
    const conn = (navigator as unknown as { connection?: { saveData?: boolean } }).connection;
    const saveData = conn?.saveData === true;

    if (prefersReduced || coarse || saveData) return;

    let cancelled = false;
    let cleanup: (() => void) | undefined;

    // Dynamic import keeps GSAP/Lenis out of the initial bundle and out of the
    // server render entirely.
    void (async () => {
      const [{ default: Lenis }, { gsap }, { ScrollTrigger }] = await Promise.all([
        import("lenis"),
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);
      if (cancelled) return;

      gsap.registerPlugin(ScrollTrigger);

      // A lerp-based glide (not a fixed duration) reads as "smoother": each
      // frame eases a fraction of the remaining distance, so fast flicks and
      // slow nudges both settle naturally. 0.085 is the sweet spot — clearly
      // smoothed, never floaty or laggy. `anchors` makes in-page hash links
      // glide too (offset clears the sticky header).
      const lenis = new Lenis({
        lerp: 0.085,
        smoothWheel: true,
        wheelMultiplier: 1,
        // Never hijack touch — native momentum is better and more predictable.
        syncTouch: false,
        anchors: { offset: -84 },
        // We drive the RAF from GSAP's ticker below, so Lenis must not also
        // run its own loop (two loops fight and stutter).
        autoRaf: false,
      });

      // Drive ScrollTrigger from Lenis' smoothed scroll position.
      lenis.on("scroll", ScrollTrigger.update);

      const raf = (time: number) => lenis.raf(time * 1000);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);

      // Expose the instance for opt-in consumers (e.g. scrollTo on nav).
      (window as unknown as { __planchieLenis?: unknown }).__planchieLenis = lenis;

      cleanup = () => {
        gsap.ticker.remove(raf);
        lenis.off("scroll", ScrollTrigger.update);
        lenis.destroy();
        delete (window as unknown as { __planchieLenis?: unknown }).__planchieLenis;
      };
    })();

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [resolved]);

  return null;
}
