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

export interface DevPhoto {
  data: Buffer;
  mime: string;
  byteSize: number;
  updatedAt: number;
}

export interface DevStatusStamp {
  stampType: string;
  firstCompletedAt: number;
}

const globalForProfiles = globalThis as unknown as {
  __planchieProfileDevStore?: Map<string, UserProfile>;
  __planchiePhotoDevStore?: Map<string, DevPhoto>;
  __planchieStatusStampDevStore?: Map<string, Map<string, DevStatusStamp>>;
};

function store(): Map<string, UserProfile> {
  if (!globalForProfiles.__planchieProfileDevStore) {
    globalForProfiles.__planchieProfileDevStore = new Map();
  }
  return globalForProfiles.__planchieProfileDevStore;
}

function photoStore(): Map<string, DevPhoto> {
  if (!globalForProfiles.__planchiePhotoDevStore) {
    globalForProfiles.__planchiePhotoDevStore = new Map();
  }
  return globalForProfiles.__planchiePhotoDevStore;
}

export function devGetPhoto(userId: string): DevPhoto | null {
  return photoStore().get(userId) ?? null;
}

export function devSetPhoto(userId: string, photo: Omit<DevPhoto, "updatedAt">): void {
  photoStore().set(userId, { ...photo, updatedAt: Date.now() });
}

export function devDeletePhoto(userId: string): void {
  photoStore().delete(userId);
}

function statusStampStore(): Map<string, Map<string, DevStatusStamp>> {
  if (!globalForProfiles.__planchieStatusStampDevStore) {
    globalForProfiles.__planchieStatusStampDevStore = new Map();
  }
  return globalForProfiles.__planchieStatusStampDevStore;
}

export function devGetStatusStamp(userId: string, stampType: string): DevStatusStamp | null {
  return statusStampStore().get(userId)?.get(stampType) ?? null;
}

/** Idempotent: only sets the stamp if absent; returns the (existing or new) stamp. */
export function devAwardStatusStamp(userId: string, stampType: string): DevStatusStamp {
  const s = statusStampStore();
  let userStamps = s.get(userId);
  if (!userStamps) {
    userStamps = new Map();
    s.set(userId, userStamps);
  }
  const existing = userStamps.get(stampType);
  if (existing) return existing;
  const stamp: DevStatusStamp = { stampType, firstCompletedAt: Date.now() };
  userStamps.set(stampType, stamp);
  return stamp;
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
  delete globalForProfiles.__planchiePhotoDevStore;
  delete globalForProfiles.__planchieStatusStampDevStore;
}
