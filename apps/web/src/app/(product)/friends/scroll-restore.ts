"use client";

import { useScrollRestore as useSharedScrollRestore } from "@/lib/scroll-restore";

/**
 * PR11 — preserve scroll position per list key.
 *
 * The «روابط من» page has several role-separated lists (friends, requests,
 * groups, saved). When the member opens a detail and comes back, the list
 * they were on and the scroll offset they were at are restored from
 * sessionStorage. The key is scoped to the page so other routes are untouched.
 *
 * SR01 lifted the implementation to `@/lib/scroll-restore`; this wrapper keeps
 * the existing `planchie:relations:scroll:` namespace so saved positions from
 * before the lift still restore.
 */
const PREFIX = "planchie:relations:scroll:";

export function useScrollRestore(key: string): void {
  useSharedScrollRestore(key, PREFIX);
}
