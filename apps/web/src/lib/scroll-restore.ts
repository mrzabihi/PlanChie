"use client";

import { useEffect, useRef } from "react";

/**
 * Session-scoped scroll restoration (SR01).
 *
 * Saves the window scroll position under a per-surface key while the user
 * scrolls, and restores it once when the surface mounts again (e.g. after
 * navigating to search and coming back). Uses sessionStorage so the position
 * is per-tab and never leaks across accounts or devices.
 */
export const SCROLL_PREFIX = "planchie:scroll:";

/** Parse a stored scroll offset; returns null for missing/invalid values. */
export function parseScrollPosition(raw: string | null): number | null {
  if (raw === null) return null;
  const y = Number(raw);
  if (!Number.isFinite(y) || y <= 0) return null;
  return y;
}

export function useScrollRestore(key: string, prefix: string = SCROLL_PREFIX): void {
  // Restore once per key: on first mount and again whenever the key changes
  // (e.g. switching between the role-separated lists on «روابط من»).
  const restoredKey = useRef<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (restoredKey.current === key) return;
    restoredKey.current = key;
    try {
      const y = parseScrollPosition(window.sessionStorage.getItem(prefix + key));
      if (y !== null) {
        window.requestAnimationFrame(() => window.scrollTo(0, y));
      }
    } catch {
      /* storage may be unavailable (private mode) — restoration is best-effort */
    }
  }, [key, prefix]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        try {
          window.sessionStorage.setItem(prefix + key, String(window.scrollY));
        } catch {
          /* ignore */
        }
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [key, prefix]);
}
