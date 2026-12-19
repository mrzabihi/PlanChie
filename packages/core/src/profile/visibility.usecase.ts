/**
 * Per-field profile visibility use-cases (ST02).
 *
 * Owner-scoped: a caller can only read or change their OWN visibility policy.
 * The policy is stored on `user_profile` (one column per field, all NOT NULL
 * with privacy-first defaults) and mirrored in the dev store.
 *
 * The read paths that expose another user's profile data (people search,
 * collaborator cards) call `getVisibilityForUser` and then the pure gate in
 * `./visibility` — never the raw profile row.
 */

import { eq } from "drizzle-orm";
import { z } from "zod";
import { Errors } from "@planchie/shared";
import { db, userProfile } from "@planchie/db";
import { isDevProfileMode } from "./dev-store";
import { devGetVisibility, devSetVisibility } from "./dev-store";
import {
  DEFAULT_PROFILE_VISIBILITY,
  PROFILE_VISIBILITY_FIELDS,
  mergeVisibility,
  toVisibilityLevel,
  type ProfileVisibility,
  type VisibilityLevel,
} from "./visibility";

export type VisibilityView = ProfileVisibility;

const levelSchema = z.enum(["public", "private"]);

export const updateVisibilityInput = z.object({
  name: levelSchema.optional(),
  handle: levelSchema.optional(),
  avatar: levelSchema.optional(),
  bio: levelSchema.optional(),
  city: levelSchema.optional(),
  birthDate: levelSchema.optional(),
  activities: levelSchema.optional(),
});

function toView(v: ProfileVisibility): VisibilityView {
  return {
    name: v.name,
    handle: v.handle,
    avatar: v.avatar,
    bio: v.bio,
    city: v.city,
    birthDate: v.birthDate,
    activities: v.activities,
  };
}

/**
 * Map the seven visibility columns (possibly NULL when the user has no
 * profile row yet) to a policy. NULL falls back to the privacy-first default
 * for that field, so a missing row never widens exposure.
 */
export function visibilityFromColumns(row: {
  nameVisibility: string | null;
  handleVisibility: string | null;
  avatarVisibility: string | null;
  bioVisibility: string | null;
  cityVisibility: string | null;
  birthDateVisibility: string | null;
  activitiesVisibility: string | null;
}): ProfileVisibility {
  return {
    name: row.nameVisibility === null ? DEFAULT_PROFILE_VISIBILITY.name : toVisibilityLevel(row.nameVisibility),
    handle:
      row.handleVisibility === null
        ? DEFAULT_PROFILE_VISIBILITY.handle
        : toVisibilityLevel(row.handleVisibility),
    avatar:
      row.avatarVisibility === null
        ? DEFAULT_PROFILE_VISIBILITY.avatar
        : toVisibilityLevel(row.avatarVisibility),
    bio: row.bioVisibility === null ? DEFAULT_PROFILE_VISIBILITY.bio : toVisibilityLevel(row.bioVisibility),
    city:
      row.cityVisibility === null ? DEFAULT_PROFILE_VISIBILITY.city : toVisibilityLevel(row.cityVisibility),
    birthDate:
      row.birthDateVisibility === null
        ? DEFAULT_PROFILE_VISIBILITY.birthDate
        : toVisibilityLevel(row.birthDateVisibility),
    activities:
      row.activitiesVisibility === null
        ? DEFAULT_PROFILE_VISIBILITY.activities
        : toVisibilityLevel(row.activitiesVisibility),
  };
}

const fromDbRow = visibilityFromColumns;

/** The owner's own visibility policy. */
export async function getMyVisibility(userId: string): Promise<VisibilityView> {
  if (!userId) throw Errors.forbidden();
  if (isDevProfileMode()) return toView(devGetVisibility(userId));

  const [row] = await db
    .select({
      nameVisibility: userProfile.nameVisibility,
      handleVisibility: userProfile.handleVisibility,
      avatarVisibility: userProfile.avatarVisibility,
      bioVisibility: userProfile.bioVisibility,
      cityVisibility: userProfile.cityVisibility,
      birthDateVisibility: userProfile.birthDateVisibility,
      activitiesVisibility: userProfile.activitiesVisibility,
    })
    .from(userProfile)
    .where(eq(userProfile.userId, userId))
    .limit(1);

  return row ? toView(fromDbRow(row)) : { ...DEFAULT_PROFILE_VISIBILITY };
}

/**
 * The visibility policy of ANY user, for a server-side gate. Absent row →
 * privacy-first defaults. Never throws for a missing user (fail closed).
 */
export async function getVisibilityForUser(userId: string): Promise<ProfileVisibility> {
  if (!userId) return { ...DEFAULT_PROFILE_VISIBILITY };
  if (isDevProfileMode()) return devGetVisibility(userId);

  const [row] = await db
    .select({
      nameVisibility: userProfile.nameVisibility,
      handleVisibility: userProfile.handleVisibility,
      avatarVisibility: userProfile.avatarVisibility,
      bioVisibility: userProfile.bioVisibility,
      cityVisibility: userProfile.cityVisibility,
      birthDateVisibility: userProfile.birthDateVisibility,
      activitiesVisibility: userProfile.activitiesVisibility,
    })
    .from(userProfile)
    .where(eq(userProfile.userId, userId))
    .limit(1);

  return row ? fromDbRow(row) : { ...DEFAULT_PROFILE_VISIBILITY };
}

/** Update the owner's own policy. Partial: omitted fields keep their value. */
export async function updateMyVisibility(
  userId: string,
  input: z.input<typeof updateVisibilityInput>,
): Promise<VisibilityView> {
  if (!userId) throw Errors.forbidden();
  const parsed = updateVisibilityInput.parse(input);

  if (isDevProfileMode()) {
    return toView(devSetVisibility(userId, parsed));
  }

  const current = await getVisibilityForUser(userId);
  const next = mergeVisibility(current, parsed as Partial<ProfileVisibility>);

  const set: Partial<typeof userProfile.$inferInsert> = {
    nameVisibility: next.name,
    handleVisibility: next.handle,
    avatarVisibility: next.avatar,
    bioVisibility: next.bio,
    cityVisibility: next.city,
    birthDateVisibility: next.birthDate,
    activitiesVisibility: next.activities,
    updatedAt: new Date(),
  };

  await db
    .insert(userProfile)
    .values({ userId, ...set })
    .onConflictDoUpdate({ target: userProfile.userId, set });

  return toView(next);
}

/** Exposed for tests / callers that need the canonical field list. */
export { PROFILE_VISIBILITY_FIELDS };
export type { VisibilityLevel };
