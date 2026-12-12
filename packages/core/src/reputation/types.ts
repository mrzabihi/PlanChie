/**
 * Reputation (redesign epic Phase 2) — domain types.
 *
 * THREE INDEPENDENT identities, never merged:
 *   - experience: کیفیت خود تجربه (target = plan)
 *   - organizer:  اعتبار برگزارکننده (target = user)
 *   - group:      کیفیت تجربهٔ اجتماعی گروه (target = channel)
 *
 * A rating is only eligible after SERVER-VERIFIED attendance. It starts
 * `pending` and a curator moderates it. Every row carries source + checked_at
 * + confidence (non-negotiable #5: no fabricated data).
 */

export type RatingIdentity = "experience" | "organizer" | "group";
export type RatingStatus = "pending" | "approved" | "rejected" | "flagged";
export type RatingSource = "verified_attendance" | "host_verified";

/** Per-dimension scores, each 1–5. The exact keys depend on the identity. */
export type RatingScores = Record<string, number>;

export interface RatingBase {
  id: string;
  raterId: string;
  scores: RatingScores;
  /** Overall 1–5 for this identity. */
  overall: number;
  comment: string | null;
  status: RatingStatus;
  source: RatingSource;
  /** ISO timestamp of when the server verified participation. */
  checkedAt: string;
  /** 0–1 confidence in provenance (1 = fully verified). */
  confidence: number;
  createdAt: string;
}

export interface ExperienceRating extends RatingBase {
  identity: "experience";
  planId: string;
  occurrenceId: string | null;
}

export interface OrganizerRating extends RatingBase {
  identity: "organizer";
  organizerId: string;
  planId: string | null;
  occurrenceId: string | null;
}

export interface GroupRating extends RatingBase {
  identity: "group";
  channelId: string;
  planId: string | null;
}

export type AnyRating = ExperienceRating | OrganizerRating | GroupRating;

/** The dimensions each identity scores. Kept separate on purpose. */
export const RATING_DIMENSIONS: Record<RatingIdentity, readonly string[]> = {
  experience: ["quality", "value", "organization"],
  organizer: ["trust", "communication", "reliability"],
  group: ["welcome", "safety", "connection"],
} as const;

/** Aggregated, per-identity summary. Never a single cross-identity score. */
export interface RatingSummary {
  identity: RatingIdentity;
  /** Number of APPROVED ratings only. */
  count: number;
  /** Mean overall (approved only), 0 when count = 0. */
  average: number;
  /** Per-dimension means (approved only). */
  dimensions: Record<string, number>;
  /** Distribution of overall 1–5 (approved only). */
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
}

/** Eligibility proof the caller must supply — never inferred from a link view. */
export interface AttendanceProof {
  /** The rater's membership status at verification time. */
  membershipStatus: "checked_in" | "attended";
  /** The plan the attendance was for. */
  planId: string;
  /** Optional occurrence. */
  occurrenceId?: string | null;
  /** Optional channel (group) the plan belonged to. */
  channelId?: string | null;
  /** The host/organizer of the plan (for organizer ratings). */
  organizerId?: string | null;
}
