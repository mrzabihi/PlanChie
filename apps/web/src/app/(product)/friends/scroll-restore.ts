"use client";

import { useEffect, useRef } from "react";

/**
 * PR11 — preserve scroll position per list key.
 *
 * The «روابط من» page has several role-separated lists (friends, requests,
 * groups, saved). When the member opens a detail and comes back, the list
 * they were on and the scroll offset they were at are restored from
 * sessionStorage. The key is scoped to the page so other routes are untouched.
 */
const PREFIX = "planchie:relations:scroll:";

export function useScrollRestore(key: string): void {
  const restored = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (restored.current) return;
    restored.current = true;
    try {
      const raw = window.sessionStorage.getItem(PREFIX + key);
      if (raw) {
        const y = Number(raw);
        if (Number.isFinite(y) && y > 0) {
          // Wait one frame so the list has painted before scrolling.
          window.requestAnimationFrame(() => window.scrollTo(0, y));
        }
      }
    } catch {
      // sessionStorage can be unavailable (private mode); scroll restore is
      // a progressive enhancement, never a hard failure.
    }
  }, [key]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        try {
          window.sessionStorage.setItem(PREFIX + key, String(window.scrollY));
        } catch {
          // ignore — see above
        }
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [key]);
}
