/**
 * Identity profile — the account holder's own, private identity record.
 * Kept separate from the public-facing passport (see PassportProfile) so
 * sensitive fields never reach a public surface.
 */

export interface UserProfile {
  firstNameFa: string | null;
  lastNameFa: string | null;
  firstNameEn: string | null;
  lastNameEn: string | null;
  /** Date-only, Gregorian ISO "YYYY-MM-DD" — single source of truth for both calendars. */
  birthDate: string | null;
  fatherNameFa: string | null;
  /**
   * National ID (کد ملی) — SENSITIVE. Stored encrypted at rest in production
   * (`national_id_enc`). The dev store keeps it in-memory only (never on disk).
   */
  nationalIdEnc: string | null;
  /**
   * Avatar — either a relative internal image path (`/brand/avatars/…`) or a
   * generated-avatar token (`initials:<color>`). Never an external host.
   */
  avatarUrl: string | null;
  cityFa: string | null;
  cityEn: string | null;
  provinceFa: string | null;
  provinceEn: string | null;
  countryFa: string | null;
  countryEn: string | null;
  bio: string | null;
  updatedAt: number;
}

/** Editable, validated identity fields (nationalId is the raw 10-digit input). */
export type UserProfilePatch = Partial<
  Omit<UserProfile, "updatedAt" | "nationalIdEnc"> & { nationalId: string | null }
>;

export const PROFILE_LIMITS = {
  name: 64,
  fatherName: 64,
  city: 64,
  province: 64,
  country: 64,
  bio: 280,
  avatarUrl: 200,
} as const;
