import { and, eq, isNull } from "drizzle-orm";
import { db, user as userTable, userProfile } from "@planchie/db";
import { devGetProfile, devUpsertProfile, isDevProfileMode } from "./dev-store";
import { devGetUser, isDevAuthMode } from "../auth/dev-store";
import { encryptNationalId } from "./encryption";
import { PROFILE_LIMITS, type UserProfile, type UserProfilePatch } from "./types";

export interface AccountIdentity {
  displayName: string | null;
  email: string | null;
  role: "user" | "curator" | "admin";
  createdAt: number;
}

/** Minimal account identity (name/email/role/since) for private profile views. */
export async function getAccountIdentity(userId: string): Promise<AccountIdentity | null> {
  if (isDevAuthMode()) {
    const u = devGetUser(userId);
    if (!u) return null;
    return { displayName: u.displayName, email: u.email, role: u.role, createdAt: u.createdAt };
  }

  const [row] = await db
    .select({
      displayName: userTable.displayName,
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

/** Internal path only — no external hosts (privacy: no image beacons). */
function validAvatarUrl(v: string | null): string | null {
  if (v == null) return null;
  const t = v.trim();
  if (!t) return null;
  if (/^(https?:)?\/\//i.test(t)) return null;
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
  const bio = within(clean(patch.bio), PROFILE_LIMITS.bio);

  if (patch.firstNameFa !== undefined) next.firstNameFa = firstNameFa;
  if (patch.lastNameFa !== undefined) next.lastNameFa = lastNameFa;
  if (patch.firstNameEn !== undefined) next.firstNameEn = firstNameEn;
  if (patch.lastNameEn !== undefined) next.lastNameEn = lastNameEn;
  if (patch.fatherNameFa !== undefined) next.fatherNameFa = fatherNameFa;
  if (patch.cityFa !== undefined) next.cityFa = cityFa;
  if (patch.cityEn !== undefined) next.cityEn = cityEn;
  if (patch.bio !== undefined) next.bio = bio;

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
  const { next, rejected } = normalizeProfilePatch(patch);
  if (isDevProfileMode()) {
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
  if (next.bio !== undefined) set.bio = next.bio;
  if (nationalIdEnc !== undefined) set.nationalIdEnc = nationalIdEnc;

  const [row] = await db
    .insert(userProfile)
    .values({ userId, ...set })
    .onConflictDoUpdate({ target: userProfile.userId, set })
    .returning();

  // `.returning()` always yields the upserted row; the guard only satisfies
  // strict index typing (noUncheckedIndexedAccess).
  if (!row) return { profile: emptyProfile(), rejected };
  return { profile: fromDbRow(row), rejected };
}
