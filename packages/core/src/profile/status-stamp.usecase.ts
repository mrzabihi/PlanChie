import { and, eq } from "drizzle-orm";
import { db, profileStatusStamp } from "@planchie/db";
import {
  devAwardStatusStamp,
  devGetStatusStamp,
  isDevProfileMode,
} from "./dev-store";
import { getProfileCompletion } from "./usecase";

/**
 * Profile status stamp — «آماده به کار» (ready).
 *
 * Awarded once the owner's profile reaches 100% completion, even with zero
 * experiences. Idempotent: the (user_id, stamp_type) PK means re-reaching 100%
 * never duplicates the stamp, and `firstCompletedAt` is the one-time moment the
 * profile first became complete.
 *
 * The stamp is derived from the SAME completion contract the progress bar uses
 * (`getProfileCompletion`), so the bar and the stamp can never disagree.
 */

export const READY_STAMP = "ready" as const;

export interface StatusStamp {
  stampType: string;
  firstCompletedAt: number;
}

/** Read the owner's ready stamp, if any. */
export async function getReadyStamp(userId: string): Promise<StatusStamp | null> {
  if (isDevProfileMode()) {
    const s = devGetStatusStamp(userId, READY_STAMP);
    return s ? { stampType: s.stampType, firstCompletedAt: s.firstCompletedAt } : null;
  }
  const [row] = await db
    .select({
      stampType: profileStatusStamp.stampType,
      firstCompletedAt: profileStatusStamp.firstCompletedAt,
    })
    .from(profileStatusStamp)
    .where(
      and(
        eq(profileStatusStamp.userId, userId),
        eq(profileStatusStamp.stampType, READY_STAMP),
      ),
    )
    .limit(1);
  return row ? { stampType: row.stampType, firstCompletedAt: row.firstCompletedAt.getTime() } : null;
}

/**
 * Award the ready stamp if the profile is 100% complete. Idempotent — safe to
 * call on every profile load. Returns the stamp (existing or newly created) or
 * null when the profile is not yet complete.
 */
export async function syncReadyStamp(userId: string): Promise<StatusStamp | null> {
  const completion = await getProfileCompletion(userId);
  if (!completion.isComplete) {
    // Do not revoke an already-earned stamp: completion is a milestone, not a
    // live gate. Once earned, «آماده به کار» stays.
    return getReadyStamp(userId);
  }

  if (isDevProfileMode()) {
    const s = devAwardStatusStamp(userId, READY_STAMP);
    return { stampType: s.stampType, firstCompletedAt: s.firstCompletedAt };
  }

  // Insert-if-absent; on conflict keep the original first_completed_at.
  await db
    .insert(profileStatusStamp)
    .values({ userId, stampType: READY_STAMP })
    .onConflictDoNothing({ target: [profileStatusStamp.userId, profileStatusStamp.stampType] });
  return getReadyStamp(userId);
}
