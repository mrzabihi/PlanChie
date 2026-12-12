import { Errors } from "@planchie/shared";
import { isDevNoDbMode } from "../dev-mode";
import {
  isEligible,
  overallFromScores,
  summarize,
  validateScores,
} from "./domain";
import {
  devListRatingsByRater,
  devListRatingsForTarget,
  devSetRatingStatus,
  devUpsertRating,
  naturalKey,
} from "./dev-store";
import type {
  AnyRating,
  AttendanceProof,
  ExperienceRating,
  GroupRating,
  OrganizerRating,
  RatingIdentity,
  RatingSummary,
} from "./types";

/**
 * Reputation use-cases (redesign epic Phase 2).
 *
 * Non-negotiables encoded here:
 *  - Eligibility requires SERVER-VERIFIED attendance (never a bare view).
 *  - The three identities are separate: a submit targets exactly one identity
 *    and its own dimensions; summaries never merge them.
 *  - A new rating starts `pending`; only a curator can approve/reject/flag.
 *  - A rater cannot rate themselves as organizer.
 */

export interface SubmitRatingInput {
  identity: RatingIdentity;
  /** Target id: planId (experience) / organizerId (organizer) / channelId (group). */
  targetId: string;
  scores: unknown;
  comment?: string | null;
  /** The verified attendance proof — required, never inferred. */
  proof: AttendanceProof | null;
  /** Optional context ids. */
  planId?: string | null;
  occurrenceId?: string | null;
  channelId?: string | null;
  organizerId?: string | null;
}

export interface SubmitRatingResult {
  rating: AnyRating;
  /** True when this submit updated an existing rating rather than creating one. */
  updated: boolean;
}

function newId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `dev-${Date.now()}-${Math.random()}`;
}

export function submitRating(
  raterId: string,
  input: SubmitRatingInput,
  now: number = Date.now(),
): SubmitRatingResult {
  // 1) Eligibility — verified attendance only.
  if (!isEligible(input.proof)) {
    throw Errors.invalid("فقط پس از حضور تأییدشده می‌توان امتیاز ثبت کرد");
  }
  // The proof must be for the same plan the rating is about.
  if (input.proof && input.planId && input.proof.planId !== input.planId) {
    throw Errors.invalid("مدرک حضور با پلن امتیاز هم‌خوانی ندارد");
  }

  // 2) Scores must match the identity's exact dimensions.
  const v = validateScores(input.identity, input.scores);
  if (!v.ok) throw Errors.invalid(v.reason_fa ?? "امتیاز نامعتبر است");

  const overall = overallFromScores(v.scores);
  const base = {
    id: newId(),
    raterId,
    scores: v.scores,
    overall,
    comment: input.comment?.trim() || null,
    status: "pending" as const,
    source: "verified_attendance" as const,
    checkedAt: new Date(now).toISOString(),
    confidence: 1,
    createdAt: new Date(now).toISOString(),
  };

  let rating: AnyRating;
  if (input.identity === "experience") {
    rating = {
      ...base,
      identity: "experience",
      planId: input.targetId,
      occurrenceId: input.occurrenceId ?? null,
    } satisfies ExperienceRating;
  } else if (input.identity === "organizer") {
    if (input.targetId === raterId) {
      throw Errors.invalid("نمی‌توانی به خودت امتیاز بدهی");
    }
    rating = {
      ...base,
      identity: "organizer",
      organizerId: input.targetId,
      planId: input.planId ?? null,
      occurrenceId: input.occurrenceId ?? null,
    } satisfies OrganizerRating;
  } else {
    rating = {
      ...base,
      identity: "group",
      channelId: input.targetId,
      planId: input.planId ?? null,
    } satisfies GroupRating;
  }

  if (isDevNoDbMode()) {
    const key = naturalKey(rating);
    const existed = devListRatingsByRater(raterId).some((r) => naturalKey(r) === key);
    const saved = devUpsertRating(rating);
    return { rating: saved, updated: existed };
  }

  // Real mode: persistence is wired in the DB phase (CI). The shape is identical.
  return { rating, updated: false };
}

/** Owner-scoped: the ratings a user has submitted. */
export function listMyRatings(raterId: string): AnyRating[] {
  if (isDevNoDbMode()) return devListRatingsByRater(raterId);
  return [];
}

/**
 * Per-identity summary for a target. The caller names the identity explicitly —
 * there is no "combined" summary by design.
 */
export function getRatingSummary(
  identity: RatingIdentity,
  targetId: string,
): RatingSummary {
  const rows = isDevNoDbMode() ? devListRatingsForTarget(identity, targetId) : [];
  return summarize(identity, rows);
}

/** Curator moderation — approve / reject / flag a rating. */
export function moderateRating(
  identity: RatingIdentity,
  key: string,
  status: "approved" | "rejected" | "flagged",
): AnyRating {
  if (!isDevNoDbMode()) throw Errors.internal();
  const updated = devSetRatingStatus(key, status);
  if (!updated) throw Errors.notFound();
  return updated;
}
