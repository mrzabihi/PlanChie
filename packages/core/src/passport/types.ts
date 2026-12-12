/**
 * Passport (J4 — ثبت و بازگشت) — domain types.
 *
 * A stamp is earned, not recorded: it is only ever created by an explicit user
 * decision (`decideStamp`) after the experience has ended. One stamp per
 * (user, experience); the passport is private by default.
 */

export interface PassportStamp {
  userId: string;
  planId: string;
  /** The World denormalized at earn time (may be null for un-tagged plans). */
  world: string | null;
  /** ISO timestamp of when the stamp was earned. */
  earnedAt: string;
}

/** The three-option prompt «آره، مهرش کن / نرفتم / بعداً». */
export type StampDecision = "earned" | "skipped" | "deferred";

/** Minimal plan facts the passport needs to decide whether a stamp is allowed. */
export interface StampTarget {
  planId: string;
  world: string | null;
  endsAt: string | null;
}

export interface DecideResult {
  stamp: PassportStamp | null;
  decision: StampDecision;
  /** Human, explainable reason when a stamp could NOT be earned (else null). */
  reason_fa: string | null;
}
