import { and, eq, isNull } from "drizzle-orm";
import { db, user as userTable, userProfile } from "@planchie/db";
import { devGetProfile, devUpsertProfile, isDevProfileMode } from "./dev-store";
import {
  devFindUserByEmail,
  devGetUser,
  devSetUserEmail,
  isDevAuthMode,
} from "../auth/dev-store";
import { encryptNationalId } from "./encryption";
import { PROFILE_LIMITS, type UserProfile, type UserProfilePatch } from "./types";
import { computeProfileCompletion, type ProfileCompletion } from "./completion";
import { validateUsername } from "./username";
import {
  canonicalCityInProvince,
  findProvince,
  isCityInProvince,
} from "../geo/iran-regions";

export interface AccountIdentity {
  displayName: string | null;
  /** Canonical public username (handle), or null when not yet chosen. */
  handle: string | null;
  email: string | null;
  role: "user" | "curator" | "admin";
  createdAt: number;
}

/** Pragmatic email shape check (RFC-lite): local@domain.tld, no spaces. */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(v: string): boolean {
  return v.length <= 254 && EMAIL_RE.test(v);
}

export type EmailUpdateResult =
  | { ok: true; email: string }
  | { ok: false; reason: "invalid" | "taken" | "unauthenticated" };

/**
 * Set the account email. Validates shape and uniqueness. In dev the email is
 * stored on the in-memory user; in production it updates `user.email` (which
 * has a unique index). Never returns another user's data.
 */
export async function updateAccountEmail(
  userId: string,
  rawEmail: string,
): Promise<EmailUpdateResult> {
  const email = rawEmail.trim().toLowerCase();
  if (!isValidEmail(email)) return { ok: false, reason: "invalid" };

  if (isDevAuthMode()) {
    const u = devGetUser(userId);
    if (!u) return { ok: false, reason: "unauthenticated" };
    const taken = devFindUserByEmail(email);
    if (taken && taken.id !== userId) return { ok: false, reason: "taken" };
    devSetUserEmail(userId, email);
    return { ok: true, email };
  }

  const [existing] = await db
    .select({ id: userTable.id })
    .from(userTable)
    .where(and(eq(userTable.email, email), isNull(userTable.deletedAt)))
    .limit(1);
  if (existing && existing.id !== userId) return { ok: false, reason: "taken" };

  await db
    .update(userTable)
    .set({ email })
    .where(and(eq(userTable.id, userId), isNull(userTable.deletedAt)));

  return { ok: true, email };
}

/** Minimal account identity (name/email/role/since) for private profile views. */
export async function getAccountIdentity(userId: string): Promise<AccountIdentity | null> {
  if (isDevAuthMode()) {
    const u = devGetUser(userId);
    if (!u) return null;
    return {
      displayName: u.displayName,
      handle: u.handle,
      email: u.email,
      role: u.role,
      createdAt: u.createdAt,
    };
  }

  const [row] = await db
    .select({
      displayName: userTable.displayName,
      handle: userTable.handle,
      email: userTable.email,
      role: userTable.role,
      createdAt: userTable.createdAt,
    })
    .from(userTable)
    .where(and(eq(userTable.id, userId), isNull(userTable.deletedAt)))
    .limit(1);

  if (!row) return null;
  return {
    displayName: row.displayName,
    handle: row.handle,
    email: row.email,
    role: row.role as AccountIdentity["role"],
    createdAt: row.createdAt.getTime(),
  };
}

/** Empty identity profile (all fields unknown). */
export function emptyProfile(): UserProfile {
  return {
    firstNameFa: null,
    lastNameFa: null,
    firstNameEn: null,
    lastNameEn: null,
    birthDate: null,
    fatherNameFa: null,
    nationalIdEnc: null,
    avatarUrl: null,
    cityFa: null,
    cityEn: null,
    provinceFa: null,
    provinceEn: null,
    countryFa: null,
    countryEn: null,
    bio: null,
    updatedAt: 0,
  };
}

function clean(v: string | null | undefined): string | null {
  if (v == null) return null;
  const t = v.trim();
  return t.length === 0 ? null : t;
}

function within(v: string | null, max: number): string | null {
  return v && v.length > max ? v.slice(0, max) : v;
}

const BIRTH_RE = /^\d{4}-\d{2}-\d{2}$/;

function validBirthDate(v: string | null): string | null {
  if (v == null) return null;
  if (!BIRTH_RE.test(v)) return null;
  const d = new Date(`${v}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  if (d.toISOString().slice(0, 10) !== v) return null; // rejects 2023-02-31 etc.
  if (d.getTime() > Date.now()) return null; // not in the future
  return v;
}

const NATIONAL_ID_RE = /^\d{10}$/;

function validNationalId(v: string | null): string | null {
  if (v == null) return null;
  return NATIONAL_ID_RE.test(v) ? v : null;
}

/**
 * Internal path only — no external hosts (privacy: no image beacons).
 * Accepts either a relative `/brand/avatars/…` path or a generated-avatar
 * token `initials:<hex>` (rendered client-side, no network request).
 */
function validAvatarUrl(v: string | null): string | null {
  if (v == null) return null;
  const t = v.trim();
  if (!t) return null;
  if (/^(https?:)?\/\//i.test(t)) return null;
  if (t.startsWith("initials:")) {
    return /^initials:[0-9a-fA-F]{3,8}$/.test(t) ? t : null;
  }
  if (!t.startsWith("/")) return null;
  return t.length > PROFILE_LIMITS.avatarUrl ? t.slice(0, PROFILE_LIMITS.avatarUrl) : t;
}

export interface ProfileUpdateResult {
  profile: UserProfile;
  /** Fields that were supplied but rejected by validation (never silently dropped). */
  rejected: string[];
}

/** Normalize + validate a patch. Invalid values are rejected (not coerced). */
export function normalizeProfilePatch(patch: UserProfilePatch): {
  next: Partial<UserProfile>;
  rejected: string[];
} {
  const rejected: string[] = [];
  const next: Partial<UserProfile> = {};

  const firstNameFa = within(clean(patch.firstNameFa), PROFILE_LIMITS.name);
  const lastNameFa = within(clean(patch.lastNameFa), PROFILE_LIMITS.name);
  const firstNameEn = within(clean(patch.firstNameEn), PROFILE_LIMITS.name);
  const lastNameEn = within(clean(patch.lastNameEn), PROFILE_LIMITS.name);
  const fatherNameFa = within(clean(patch.fatherNameFa), PROFILE_LIMITS.fatherName);
  const cityFa = within(clean(patch.cityFa), PROFILE_LIMITS.city);
  const cityEn = within(clean(patch.cityEn), PROFILE_LIMITS.city);
  const provinceFa = within(clean(patch.provinceFa), PROFILE_LIMITS.province);
  const provinceEn = within(clean(patch.provinceEn), PROFILE_LIMITS.province);
  const countryFa = within(clean(patch.countryFa), PROFILE_LIMITS.country);
  const countryEn = within(clean(patch.countryEn), PROFILE_LIMITS.country);
  const bio = within(clean(patch.bio), PROFILE_LIMITS.bio);

  if (patch.firstNameFa !== undefined) next.firstNameFa = firstNameFa;
  if (patch.lastNameFa !== undefined) next.lastNameFa = lastNameFa;
  if (patch.firstNameEn !== undefined) next.firstNameEn = firstNameEn;
  if (patch.lastNameEn !== undefined) next.lastNameEn = lastNameEn;
  if (patch.fatherNameFa !== undefined) next.fatherNameFa = fatherNameFa;
  if (patch.cityEn !== undefined) next.cityEn = cityEn;
  if (patch.provinceEn !== undefined) next.provinceEn = provinceEn;
  if (patch.countryFa !== undefined) next.countryFa = countryFa;
  if (patch.countryEn !== undefined) next.countryEn = countryEn;
  if (patch.bio !== undefined) next.bio = bio;

  // PR06 — province/city consistency, offline and without coordinates.
  // A supplied province must be one of Iran's 31 provinces; a supplied city
  // must belong to the supplied province. A lone city (no province in the
  // same patch) is accepted as-is so partial updates keep working. Rejected
  // values are NOT written (the stored value stays untouched).
  const provinceKnown = provinceFa === null ? null : findProvince(provinceFa);
  if (patch.provinceFa !== undefined) {
    if (provinceFa === null) {
      next.provinceFa = null;
    } else if (provinceKnown) {
      next.provinceFa = provinceKnown.name;
    } else {
      rejected.push("provinceFa");
    }
  }
  if (patch.cityFa !== undefined) {
    if (cityFa === null) {
      next.cityFa = null;
    } else if (provinceFa !== null) {
      if (provinceKnown && isCityInProvince(cityFa, provinceKnown.name)) {
        next.cityFa = canonicalCityInProvince(cityFa, provinceKnown.name) ?? cityFa;
      } else {
        rejected.push("cityFa");
      }
    } else {
      next.cityFa = cityFa;
    }
  }

  if (patch.birthDate !== undefined) {
    const bd = validBirthDate(clean(patch.birthDate));
    if (bd === null && clean(patch.birthDate) !== null) rejected.push("birthDate");
    next.birthDate = bd;
  }

  if (patch.avatarUrl !== undefined) {
    const av = validAvatarUrl(patch.avatarUrl);
    if (av === null && clean(patch.avatarUrl) !== null) rejected.push("avatarUrl");
    next.avatarUrl = av;
  }

  if (patch.nationalId !== undefined) {
    const nid = validNationalId(clean(patch.nationalId));
    if (nid === null && clean(patch.nationalId) !== null) rejected.push("nationalId");
    // Dev keeps raw in-memory; prod adapter encrypts before persisting.
    next.nationalIdEnc = nid;
  }

  return { next, rejected };
}

/** Map a `user_profile` row to the domain shape (Date → epoch millis). */
function fromDbRow(row: typeof userProfile.$inferSelect): UserProfile {
  return {
    firstNameFa: row.firstNameFa,
    lastNameFa: row.lastNameFa,
    firstNameEn: row.firstNameEn,
    lastNameEn: row.lastNameEn,
    birthDate: row.birthDate,
    fatherNameFa: row.fatherNameFa,
    nationalIdEnc: row.nationalIdEnc,
    avatarUrl: row.avatarUrl,
    cityFa: row.cityFa,
    cityEn: row.cityEn,
    provinceFa: row.provinceFa,
    provinceEn: row.provinceEn,
    countryFa: row.countryFa,
    countryEn: row.countryEn,
    bio: row.bio,
    updatedAt: row.updatedAt.getTime(),
  };
}

export async function getUserProfile(userId: string): Promise<UserProfile> {
  if (isDevProfileMode()) return devGetProfile(userId) ?? emptyProfile();

  const [row] = await db
    .select()
    .from(userProfile)
    .where(eq(userProfile.userId, userId))
    .limit(1);

  return row ? fromDbRow(row) : emptyProfile();
}

export async function updateUserProfile(
  userId: string,
  patch: UserProfilePatch,
): Promise<ProfileUpdateResult> {
  return applyProfilePatch(userId, patch);
}

/**
 * PR08 — optimistic-concurrency profile update.
 *
 * The form carries the `updatedAt` it loaded. If the stored profile has moved
 * on (another tab saved first), the write is refused and the caller gets the
 * current server version to review — the user's typed input is never silently
 * overwritten and a conflict is never reported as success.
 */
export type ConditionalProfileUpdateResult =
  | { status: "updated"; profile: UserProfile; rejected: string[] }
  | { status: "conflict"; current: UserProfile };

export async function updateUserProfileIfUnchanged(
  userId: string,
  patch: UserProfilePatch,
  expectedUpdatedAt: number,
): Promise<ConditionalProfileUpdateResult> {
  const current = await getUserProfile(userId);
  if (current.updatedAt !== expectedUpdatedAt) {
    return { status: "conflict", current };
  }
  const res = await applyProfilePatch(userId, patch, expectedUpdatedAt);
  if (res.conflict) {
    return { status: "conflict", current: await getUserProfile(userId) };
  }
  return { status: "updated", profile: res.profile, rejected: res.rejected };
}

async function applyProfilePatch(
  userId: string,
  patch: UserProfilePatch,
  expectedUpdatedAt?: number,
): Promise<ProfileUpdateResult & { conflict?: boolean }> {
  const { next, rejected } = normalizeProfilePatch(patch);
  if (isDevProfileMode()) {
    if (expectedUpdatedAt !== undefined) {
      const current = devGetProfile(userId);
      if ((current?.updatedAt ?? 0) !== expectedUpdatedAt) {
        return { profile: current ?? emptyProfile(), rejected, conflict: true };
      }
    }
    return { profile: devUpsertProfile(userId, next), rejected };
  }

  // `next.nationalIdEnc` holds the RAW 10-digit id here; encrypt before persisting.
  // Fail-closed: if the encryption key is unavailable, reject the field rather than
  // write plaintext — and leave any already-stored value untouched.
  let nationalIdEnc: string | null | undefined;
  if (next.nationalIdEnc !== undefined) {
    if (next.nationalIdEnc === null) {
      nationalIdEnc = null; // explicit clear
    } else {
      const enc = encryptNationalId(next.nationalIdEnc);
      if (!enc) {
        rejected.push("nationalId");
        nationalIdEnc = undefined; // unavailable → do not touch stored value
      } else {
        nationalIdEnc = enc;
      }
    }
  }

  const set: Partial<typeof userProfile.$inferInsert> = { updatedAt: new Date() };
  if (next.firstNameFa !== undefined) set.firstNameFa = next.firstNameFa;
  if (next.lastNameFa !== undefined) set.lastNameFa = next.lastNameFa;
  if (next.firstNameEn !== undefined) set.firstNameEn = next.firstNameEn;
  if (next.lastNameEn !== undefined) set.lastNameEn = next.lastNameEn;
  if (next.birthDate !== undefined) set.birthDate = next.birthDate;
  if (next.fatherNameFa !== undefined) set.fatherNameFa = next.fatherNameFa;
  if (next.avatarUrl !== undefined) set.avatarUrl = next.avatarUrl;
  if (next.cityFa !== undefined) set.cityFa = next.cityFa;
  if (next.cityEn !== undefined) set.cityEn = next.cityEn;
  if (next.provinceFa !== undefined) set.provinceFa = next.provinceFa;
  if (next.provinceEn !== undefined) set.provinceEn = next.provinceEn;
  if (next.countryFa !== undefined) set.countryFa = next.countryFa;
  if (next.countryEn !== undefined) set.countryEn = next.countryEn;
  if (next.bio !== undefined) set.bio = next.bio;
  if (nationalIdEnc !== undefined) set.nationalIdEnc = nationalIdEnc;

  const [row] = await db
    .insert(userProfile)
    .values({ userId, ...set })
    .onConflictDoUpdate({
      target: userProfile.userId,
      set,
      // PR08 — only overwrite when the row is still the version the form loaded.
      ...(expectedUpdatedAt !== undefined
        ? { setWhere: eq(userProfile.updatedAt, new Date(expectedUpdatedAt)) }
        : {}),
    })
    .returning();

  // `.returning()` always yields the upserted row; the guard only satisfies
  // strict index typing (noUncheckedIndexedAccess). With a conditional update
  // an empty result means the row changed underneath us → conflict.
  if (!row) {
    if (expectedUpdatedAt !== undefined) {
      return { profile: emptyProfile(), rejected, conflict: true };
    }
    return { profile: emptyProfile(), rejected };
  }
  return { profile: fromDbRow(row), rejected };
}

/**
 * Server-side profile completion — the single source of truth for the progress
 * bar and the «آماده به کار» passport stamp. Reads the account handle + the
 * identity profile and applies the six-criteria contract.
 *
 * `hasDeliberateImage` is true only when the user has an explicit avatar/photo
 * (a null avatarUrl means the client renders initials — not a deliberate
 * choice). Phase 3 adds explicit avatarId/uploadedPhotoId/activeImageSource.
 */
export async function getProfileCompletion(userId: string): Promise<ProfileCompletion> {
  const [account, profile] = await Promise.all([
    getAccountIdentity(userId),
    getUserProfile(userId),
  ]);

  const username = account?.handle ?? null;
  const usernameValid = username ? validateUsername(username).ok : false;

  return computeProfileCompletion({
    username,
    usernameValid,
    firstNameFa: profile.firstNameFa,
    lastNameFa: profile.lastNameFa,
    provinceFa: profile.provinceFa,
    cityFa: profile.cityFa,
    bio: profile.bio,
    hasDeliberateImage: Boolean(profile.avatarUrl),
  });
}
