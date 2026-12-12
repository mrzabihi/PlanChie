import type {
  AnyRating,
  AttendanceProof,
  RatingIdentity,
  RatingScores,
  RatingSummary,
} from "./types";
import { RATING_DIMENSIONS } from "./types";

/**
 * Reputation domain rules — pure, no I/O.
 *
 * These encode the non-negotiables so they can be unit-tested in isolation:
 *  - eligibility requires verified attendance (never a bare view)
 *  - scores are 1–5 integers on the identity's exact dimensions
 *  - the three identities are never merged
 */

/** Only a checked-in / attended membership qualifies. */
export function isEligible(proof: AttendanceProof | null | undefined): boolean {
  if (!proof) return false;
  return proof.membershipStatus === "checked_in" || proof.membershipStatus === "attended";
}

export interface ScoreValidation {
  ok: boolean;
  /** Persian, human reason when invalid. */
  reason_fa: string | null;
  /** Normalized scores (only when ok). */
  scores: RatingScores;
}

/**
 * Validate a score map against the identity's exact dimensions. Every required
 * dimension must be present and an integer 1–5; unknown keys are rejected so a
 * caller cannot smuggle a cross-identity dimension in.
 */
export function validateScores(identity: RatingIdentity, raw: unknown): ScoreValidation {
  const required = RATING_DIMENSIONS[identity];
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, reason_fa: "امتیازها نامعتبر است", scores: {} };
  }
  const input = raw as Record<string, unknown>;
  const scores: RatingScores = {};

  for (const key of Object.keys(input)) {
    if (!required.includes(key)) {
      return { ok: false, reason_fa: `بُعد ناشناخته: ${key}`, scores: {} };
    }
  }
  for (const dim of required) {
    const v = input[dim];
    if (typeof v !== "number" || !Number.isInteger(v) || v < 1 || v > 5) {
      return { ok: false, reason_fa: `امتیاز «${dim}» باید عددی بین ۱ تا ۵ باشد`, scores: {} };
    }
    scores[dim] = v;
  }
  return { ok: true, reason_fa: null, scores };
}

/** Overall = rounded mean of the dimension scores (1–5). */
export function overallFromScores(scores: RatingScores): number {
  const values = Object.values(scores);
  if (values.length === 0) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return Math.round(mean);
}

/**
 * Aggregate APPROVED ratings for one identity. Never mixes identities — the
 * caller passes rows of a single identity and gets a single summary back.
 */
export function summarize(identity: RatingIdentity, ratings: AnyRating[]): RatingSummary {
  const approved = ratings.filter((r) => r.identity === identity && r.status === "approved");
  const distribution: RatingSummary["distribution"] = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const dimTotals: Record<string, { sum: number; n: number }> = {};

  let overallSum = 0;
  for (const r of approved) {
    overallSum += r.overall;
    const bucket = Math.min(5, Math.max(1, Math.round(r.overall))) as 1 | 2 | 3 | 4 | 5;
    distribution[bucket] += 1;
    for (const [dim, val] of Object.entries(r.scores)) {
      const t = (dimTotals[dim] ??= { sum: 0, n: 0 });
      t.sum += val;
      t.n += 1;
    }
  }

  const dimensions: Record<string, number> = {};
  for (const [dim, t] of Object.entries(dimTotals)) {
    dimensions[dim] = t.n > 0 ? Math.round((t.sum / t.n) * 10) / 10 : 0;
  }

  return {
    identity,
    count: approved.length,
    average: approved.length > 0 ? Math.round((overallSum / approved.length) * 10) / 10 : 0,
    dimensions,
    distribution,
  };
}
