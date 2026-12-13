/**
 * Badge / stamp rule engine (owner directive 2026-12-13) — pure, testable, no DB.
 *
 * A badge is a durable, explainable achievement derived from REAL events the
 * platform already records (a verified check-in, a paid donation, hosting a
 * completed experience). It is never awarded from fabricated data, and every
 * badge carries a human, Persian explanation of why it was earned.
 *
 * This module is the single source of truth for the rules. The caller feeds it
 * a snapshot of a user's real activity; the engine returns the badges that
 * snapshot satisfies. Issuance/persistence is a separate, idempotent step.
 */

/** The real events the engine reasons over. All counts are non-negative. */
export interface BadgeActivity {
  /** Verified check-ins (a guest actually attended). */
  verifiedCheckIns: number;
  /** Distinct worlds the user has attended an experience in. */
  distinctWorlds: number;
  /** Experiences the user hosted that reached `completed`. */
  hostedCompleted: number;
  /** Paid donations (verified). Zero until payment is live. */
  paidDonations: number;
  /** Consecutive weeks with at least one verified check-in. */
  weeklyStreak: number;
}

export type BadgeId =
  | "first_step"
  | "explorer"
  | "world_walker"
  | "host"
  | "supporter"
  | "regular";

export interface BadgeDefinition {
  id: BadgeId;
  /** Persian title shown on the passport. */
  title: string;
  /** Persian, explainable reason — why this badge was earned. */
  reason: string;
  /** Pure predicate over the activity snapshot. */
  earned: (a: BadgeActivity) => boolean;
}

/**
 * The badge catalogue. Order is stable (used for deterministic output). Each
 * `reason` is a complete, honest sentence — no Latin punctuation separators.
 */
export const BADGE_CATALOGUE: readonly BadgeDefinition[] = [
  {
    id: "first_step",
    title: "اولین قدم",
    reason: "در نخستین تجربه‌ات حضور تأییدشده داشتی",
    earned: (a) => a.verifiedCheckIns >= 1,
  },
  {
    id: "explorer",
    title: "کاوشگر",
    reason: "در پنج تجربه حضور تأییدشده داشتی",
    earned: (a) => a.verifiedCheckIns >= 5,
  },
  {
    id: "world_walker",
    title: "جهان‌گرد",
    reason: "در سه جهان مختلف تجربه کرده‌ای",
    earned: (a) => a.distinctWorlds >= 3,
  },
  {
    id: "host",
    title: "میزبان",
    reason: "یک تجربه را تا پایان میزبانی کردی",
    earned: (a) => a.hostedCompleted >= 1,
  },
  {
    id: "supporter",
    title: "حامی",
    reason: "با یک حمایت پرداخت‌شده از میزبان پشتیبانی کردی",
    earned: (a) => a.paidDonations >= 1,
  },
  {
    id: "regular",
    title: "همراه همیشگی",
    reason: "چهار هفته پیاپی در تجربه‌ای حاضر بوده‌ای",
    earned: (a) => a.weeklyStreak >= 4,
  },
] as const;

/** An earned badge with its explanation, ready to persist or render. */
export interface EarnedBadge {
  id: BadgeId;
  title: string;
  reason: string;
}

/**
 * Evaluate the catalogue against an activity snapshot. Returns only the badges
 * the snapshot satisfies, in catalogue order. Pure and deterministic.
 */
export function evaluateBadges(activity: BadgeActivity): EarnedBadge[] {
  return BADGE_CATALOGUE.filter((b) => b.earned(activity)).map((b) => ({
    id: b.id,
    title: b.title,
    reason: b.reason,
  }));
}

/** The ids of the badges a snapshot satisfies (for idempotent diffing). */
export function earnedBadgeIds(activity: BadgeActivity): BadgeId[] {
  return evaluateBadges(activity).map((b) => b.id);
}

/**
 * Given the badges a user already holds and a fresh activity snapshot, return
 * only the NEWLY earned badges — the idempotent issuance set. A badge already
 * held is never re-issued.
 */
export function newlyEarnedBadges(
  activity: BadgeActivity,
  alreadyHeld: readonly BadgeId[],
): EarnedBadge[] {
  const held = new Set(alreadyHeld);
  return evaluateBadges(activity).filter((b) => !held.has(b.id));
}
