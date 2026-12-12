import type { PassportStamp } from "./types";

/**
 * Pure passport rules — no IO, no store. These are the invariants the tests
 * pin down (idempotency key, "ended" rule, privacy by owner-scoping upstream).
 */

/** Stable key for "one stamp per (user, experience)". */
export function stampKey(userId: string, planId: string): string {
  return `${userId}::${planId}`;
}

/**
 * A stamp can only be earned once the experience has ended (its time passed).
 * A plan with no end time can never be "completed", so it is never stampable.
 */
export function canEarnStamp(endsAt: string | null | undefined, now: number): boolean {
  if (!endsAt) return false;
  const t = Date.parse(endsAt);
  return Number.isFinite(t) && t <= now;
}

export function sortStampsNewestFirst(stamps: PassportStamp[]): PassportStamp[] {
  return [...stamps].sort((a, b) => Date.parse(b.earnedAt) - Date.parse(a.earnedAt));
}
