"use client";

import { useScrollRestore } from "@/lib/scroll-restore";

/**
 * SR01 — restores the home feed scroll position after a search round-trip.
 *
 * Mounted once on `/home`; the hook saves the offset while the user scrolls
 * and restores it on the next mount (e.g. after opening search and pressing
 * back). Renders nothing.
 */
export function HomeScrollRestore() {
  useScrollRestore("home");
  return null;
}
