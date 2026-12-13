/**
 * In-memory identity-profile store for LOCAL DEVELOPMENT (no database).
 * Mirrors the auth dev-store security model: only active in an explicit,
 * non-production dev session, lives on `globalThis`, discarded on exit.
 *
 * IMPORTANT: `nationalIdEnc` in dev holds the raw 10-digit input in-memory
 * only so the owner can exercise the flow; the production adapter MUST encrypt
 * it (the DB column is `national_id_enc`). Nothing here is written to disk.
 */

import { isDevAuthMode } from "../auth/dev-store";
import type { UserProfile } from "./types";

const globalForProfiles = globalThis as unknown as {
  __planchieProfileDevStore?: Map<string, UserProfile>;
};

function store(): Map<string, UserProfile> {
  if (!globalForProfiles.__planchieProfileDevStore) {
    globalForProfiles.__planchieProfileDevStore = new Map();
  }
  return globalForProfiles.__planchieProfileDevStore;
}

export function isDevProfileMode(): boolean {
  return isDevAuthMode();
}

export function devGetProfile(userId: string): UserProfile | null {
  return store().get(userId) ?? null;
}

export function devUpsertProfile(userId: string, patch: Partial<UserProfile>): UserProfile {
  const s = store();
  const existing = s.get(userId) ?? {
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
  const next: UserProfile = {
    ...existing,
    ...patch,
    updatedAt: Date.now(),
  };
  s.set(userId, next);
  return next;
}

export function devResetProfileStore(): void {
  delete globalForProfiles.__planchieProfileDevStore;
}
