/**
 * Per-field profile visibility (ST02).
 *
 * The account holder decides, field by field, whether a profile field is
 * `public` (visible to any signed-in viewer on search, collaborator cards and
 * any future public surface) or `private` (visible only to the owner).
 *
 * This module is PURE and is the single authority for the gate. Every read
 * path that returns another user's profile data MUST call
 * `applyIdentityVisibility` / `isFieldVisible` before returning, so a private
 * field never reaches an unauthorized viewer's API response or HTML. A browser
 * toggle is never the authority.
 *
 * Defaults are privacy-first: the three fields that were already exposed by
 * the collaborator picker (name, handle, avatar) stay `public` so existing
 * behaviour is preserved, while every other field (bio, city, birth date,
 * activities) defaults to `private`.
 */

export type VisibilityLevel = "public" | "private";

export type ProfileVisibilityField =
  | "name"
  | "handle"
  | "avatar"
  | "bio"
  | "city"
  | "birthDate"
  | "activities";

export interface ProfileVisibility {
  name: VisibilityLevel;
  handle: VisibilityLevel;
  avatar: VisibilityLevel;
  bio: VisibilityLevel;
  city: VisibilityLevel;
  birthDate: VisibilityLevel;
  activities: VisibilityLevel;
}

export const PROFILE_VISIBILITY_FIELDS: readonly ProfileVisibilityField[] = [
  "name",
  "handle",
  "avatar",
  "bio",
  "city",
  "birthDate",
  "activities",
] as const;

export const DEFAULT_PROFILE_VISIBILITY: ProfileVisibility = {
  name: "public",
  handle: "public",
  avatar: "public",
  bio: "private",
  city: "private",
  birthDate: "private",
  activities: "private",
};

export function isVisibilityLevel(value: unknown): value is VisibilityLevel {
  return value === "public" || value === "private";
}

/** Coerce a stored/unknown value to a safe level (fail closed → private). */
export function toVisibilityLevel(value: unknown): VisibilityLevel {
  return isVisibilityLevel(value) ? value : "private";
}

export type VisibilityViewer = "owner" | "other";

/**
 * The server-side gate. The owner always sees their own fields; any other
 * viewer sees a field only when it is explicitly `public`.
 */
export function isFieldVisible(level: VisibilityLevel, viewer: VisibilityViewer): boolean {
  if (viewer === "owner") return true;
  return level === "public";
}

export interface PublicIdentityInput {
  displayName: string | null;
  handle: string | null;
  avatarUrl: string | null;
}

export interface PublicIdentityView {
  displayName: string | null;
  handle: string | null;
  avatarUrl: string | null;
}

/**
 * Redact a public identity (name / handle / avatar) according to the owner's
 * visibility policy. A private field is replaced with `null` — never omitted
 * silently, so callers can render an honest placeholder.
 */
export function applyIdentityVisibility(
  identity: PublicIdentityInput,
  visibility: ProfileVisibility,
  viewer: VisibilityViewer,
): PublicIdentityView {
  if (viewer === "owner") return identity;
  return {
    displayName: isFieldVisible(visibility.name, viewer) ? identity.displayName : null,
    handle: isFieldVisible(visibility.handle, viewer) ? identity.handle : null,
    avatarUrl: isFieldVisible(visibility.avatar, viewer) ? identity.avatarUrl : null,
  };
}

/**
 * Which identity fields may be matched against a search query. A private
 * field is never matched, so a user who hides their name cannot be found by
 * name (and a user who hides both name and handle is not discoverable at all).
 */
export function searchableIdentityFields(visibility: ProfileVisibility): {
  name: boolean;
  handle: boolean;
} {
  return {
    name: visibility.name === "public",
    handle: visibility.handle === "public",
  };
}

/** True when at least one identity field is public and the user can be found. */
export function isDiscoverable(visibility: ProfileVisibility): boolean {
  const f = searchableIdentityFields(visibility);
  return f.name || f.handle;
}

/** Merge a partial update over the current policy, ignoring unknown keys. */
export function mergeVisibility(
  current: ProfileVisibility,
  patch: Partial<ProfileVisibility>,
): ProfileVisibility {
  const next: ProfileVisibility = { ...current };
  for (const field of PROFILE_VISIBILITY_FIELDS) {
    const value = patch[field];
    if (isVisibilityLevel(value)) next[field] = value;
  }
  return next;
}
