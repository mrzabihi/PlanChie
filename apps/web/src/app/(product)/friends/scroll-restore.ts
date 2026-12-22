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

export const RELATIONS_TAB_KEY = "planchie:relations:tab";

export const RELATIONS_TABS = ["friends", "requests", "groups", "saved", "suggestions"] as const;
export type RelationsTab = (typeof RELATIONS_TABS)[number];

/** Resolve a persisted tab key; unknown/missing values fall back to «دوستان». */
export function resolveRelationsTab(raw: string | null): RelationsTab {
  return raw && (RELATIONS_TABS as readonly string[]).includes(raw)
    ? (raw as RelationsTab)
    : "friends";
}

export function useScrollRestore(key: string): void {
  useSharedScrollRestore(key, PREFIX);
}
