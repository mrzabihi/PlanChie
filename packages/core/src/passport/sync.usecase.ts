/**
 * Passport stamp sync — the server-side issuance usecase.
 *
 * Reads the owner's REAL activity (account, profile completion, participations,
 * check-ins, groups, memories, hosted plans, ratings), evaluates the 30 stamp
 * conditions, and idempotently issues any newly-earned stamps. Issuance is
 * server-side and idempotent: a retried request never issues a duplicate and
 * never creates a duplicate empty page.
 *
 * Privacy: every read is owner-scoped. Nothing here crosses the owner boundary.
 *
 * Data honesty: a condition whose signal the project does not model is never
 * satisfied (see `STAMP_DATA_AVAILABILITY`). We never fabricate an activity.
 */

import { getAccountIdentity, getUserProfile } from "../profile/usecase";
import { computeProfileCompletion } from "../profile/completion";
import { getUsername } from "../profile/username.usecase";
import { listMyPlans } from "../plan/list-my-plans.usecase";
import { getPlan } from "../plan/get-plan.usecase";
import { listMyGroups } from "../channel/usecase";
import { listMyMemories } from "../magazine/memory.usecase";
import { listMyRatings } from "../reputation/usecase";
import { devListTicketsForUser, devGetCheckIn, devTicketsEnabled } from "../check-in/dev-store";
import { evaluateAllStamps, type ActivitySnapshot, type ParticipationFact } from "./conditions";
import { STAMP_CATALOG, getStamp } from "./stamp-catalog";
import {
  devIssueStamp,
  devListIssuedStamps,
  isIssuedStampDevMode,
  pagesForUser,
} from "./issued-store";
import { groupIntoPages, type IssuedStamp, type PassportPage } from "./issuance";

/** The full passport book for a user: pages + the durable stamp rows. */
export interface PassportBook {
  pages: PassportPage[];
  stamps: IssuedStamp[];
}

/** Read the owner's issued stamps and pages (owner-scoped). */
export function getPassportBook(userId: string): PassportBook {
  if (isIssuedStampDevMode()) {
    const stamps = devListIssuedStamps(userId);
    return { pages: pagesForUser(userId), stamps };
  }
  // Real mode: SELECT … WHERE user_id = $owner. Persistence is wired in the DB
  // phase (CI); the read-model shape is identical.
  return { pages: [], stamps: [] };
}

/**
 * Build the activity snapshot from real reads. In dev-no-DB mode the
 * participations come from the user's tickets + check-ins (the only real
 * attendance signal available locally); in production this reads
 * `plan_membership` joined to `plan` + `check_in`.
 */
async function buildSnapshot(userId: string, now: number): Promise<ActivitySnapshot> {
  const [account, profile, username, myPlans, groups, memories, ratings] = await Promise.all([
    getAccountIdentity(userId),
    getUserProfile(userId),
    getUsername(userId),
    listMyPlans(userId),
    listMyGroups({ userId }),
    listMyMemories(userId),
    Promise.resolve(listMyRatings(userId)),
  ]);

  const completion = computeProfileCompletion({
    username,
    usernameValid: Boolean(username),
    firstNameFa: profile.firstNameFa,
    lastNameFa: profile.lastNameFa,
    provinceFa: profile.provinceFa,
    cityFa: profile.cityFa,
    bio: profile.bio,
    hasDeliberateImage: Boolean(profile.avatarUrl),
  });

  // Participations: in dev mode, derive from the user's tickets + check-ins.
  const participations = await buildParticipations(userId);

  const publishedPlans = myPlans.filter((p) =>
    ["published", "full", "in_progress", "completed"].includes(p.status),
  ).length;
  const completedHostedPlans = myPlans.filter((p) => p.status === "completed").length;

  return {
    userId,
    accountCreatedAt: new Date(account?.createdAt ?? now).toISOString(),
    profileComplete: completion.isComplete,
    participations,
    groupsJoined: groups.length,
    memoriesCreated: memories.length,
    publishedPlans,
    completedHostedPlans,
    ratingsGiven: ratings.length,
    now,
  };
}

/** Derive participation facts from the user's tickets + check-ins (dev mode). */
async function buildParticipations(userId: string): Promise<ParticipationFact[]> {
  if (!devTicketsEnabled()) return [];
  const tickets = devListTicketsForUser(userId);
  const facts: ParticipationFact[] = [];
  for (const t of tickets) {
    const plan = await getPlan(t.planId);
    if (!plan) continue;
    const checkIn = devGetCheckIn(t.id);
    facts.push({
      planId: t.planId,
      world: plan.world,
      tags: [], // plan tags are not surfaced on PlanDetail yet
      startsAt: plan.startsAt ? plan.startsAt.toISOString() : null,
      endsAt: plan.endsAt ? plan.endsAt.toISOString() : null,
      scope: plan.scope,
      verified: Boolean(checkIn),
    });
  }
  return facts;
}

/** The result of a sync: newly issued stamps + the full book afterwards. */
export interface SyncResult {
  issued: IssuedStamp[];
  book: PassportBook;
}

/**
 * Evaluate all conditions and idempotently issue any newly-earned stamps.
 * Returns the stamps created in THIS call (empty when nothing new) plus the
 * full book. Safe to call repeatedly (e.g. on every passport page load).
 */
export async function syncPassportStamps(userId: string, now = Date.now()): Promise<SyncResult> {
  const snapshot = await buildSnapshot(userId, now);
  const earnedIds = evaluateAllStamps(snapshot);

  const issued: IssuedStamp[] = [];
  if (isIssuedStampDevMode()) {
    for (const stampId of earnedIds) {
      const def = getStamp(stampId);
      if (!def) continue;
      const { stamp, created } = devIssueStamp({
        userId,
        stampId,
        issuedAt: new Date(now).toISOString(),
        source: `condition:${stampId}`,
        planId: null,
        city: null,
      });
      if (created) issued.push(stamp);
    }
  }

  return { issued, book: getPassportBook(userId) };
}

/** The catalog ids that are currently earnable but not yet issued. */
export async function pendingStampIds(userId: string, now = Date.now()): Promise<string[]> {
  const snapshot = await buildSnapshot(userId, now);
  const earned = new Set(evaluateAllStamps(snapshot));
  const owned = new Set(getPassportBook(userId).stamps.map((s) => s.stampId));
  return STAMP_CATALOG.map((s) => s.id).filter((id) => earned.has(id) && !owned.has(id));
}

/** Re-export for callers that only need the pure grouping helper. */
export { groupIntoPages };
