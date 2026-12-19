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
import {
  DEFAULT_PROFILE_VISIBILITY,
  mergeVisibility,
  type ProfileVisibility,
} from "./visibility";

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

/** ST07 — one recorded search, owner-scoped. */
export interface DevSearchHistoryEntry {
  id: string;
  query: string;
  createdAt: number;
}

/** ST09 — one block-list row, owner-scoped (blocker → blocked). */
export interface DevBlockedUserEntry {
  blockerId: string;
  blockedId: string;
  createdAt: number;
}

const globalForProfiles = globalThis as unknown as {
  __planchieProfileDevStore?: Map<string, UserProfile>;
  __planchiePhotoDevStore?: Map<string, DevPhoto>;
  __planchieStatusStampDevStore?: Map<string, Map<string, DevStatusStamp>>;
  __planchieProfileVisibilityDevStore?: Map<string, ProfileVisibility>;
  __planchieSearchHistoryDevStore?: Map<string, DevSearchHistoryEntry[]>;
  __planchieInterestsDevStore?: Map<string, string[]>;
  __planchieBlockedUserDevStore?: Map<string, Map<string, DevBlockedUserEntry>>;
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

function visibilityStore(): Map<string, ProfileVisibility> {
  if (!globalForProfiles.__planchieProfileVisibilityDevStore) {
    globalForProfiles.__planchieProfileVisibilityDevStore = new Map();
  }
  return globalForProfiles.__planchieProfileVisibilityDevStore;
}

/** ST02 — the owner's per-field visibility policy (defaults are privacy-first). */
export function devGetVisibility(userId: string): ProfileVisibility {
  return visibilityStore().get(userId) ?? { ...DEFAULT_PROFILE_VISIBILITY };
}

export function devSetVisibility(
  userId: string,
  patch: Partial<ProfileVisibility>,
): ProfileVisibility {
  const next = mergeVisibility(devGetVisibility(userId), patch);
  visibilityStore().set(userId, next);
  return next;
}

function searchHistoryStore(): Map<string, DevSearchHistoryEntry[]> {
  if (!globalForProfiles.__planchieSearchHistoryDevStore) {
    globalForProfiles.__planchieSearchHistoryDevStore = new Map();
  }
  return globalForProfiles.__planchieSearchHistoryDevStore;
}

/** ST07 — the owner's recorded searches, newest first. */
export function devListSearchHistory(userId: string): DevSearchHistoryEntry[] {
  // Reverse first so same-millisecond entries (equal createdAt) keep the
  // newest-inserted first under the stable sort.
  return [...(searchHistoryStore().get(userId) ?? [])]
    .reverse()
    .sort((a, b) => b.createdAt - a.createdAt);
}

/** ST07 — append one search for the owner. */
export function devAddSearchHistory(userId: string, query: string): DevSearchHistoryEntry {
  const entry: DevSearchHistoryEntry = {
    id: `dev_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`,
    query,
    createdAt: Date.now(),
  };
  const s = searchHistoryStore();
  const list = s.get(userId) ?? [];
  list.push(entry);
  s.set(userId, list);
  return entry;
}

/** ST07 — hard-delete every recorded search for the owner. */
export function devClearSearchHistory(userId: string): void {
  searchHistoryStore().delete(userId);
}

function interestsStore(): Map<string, string[]> {
  if (!globalForProfiles.__planchieInterestsDevStore) {
    globalForProfiles.__planchieInterestsDevStore = new Map();
  }
  return globalForProfiles.__planchieInterestsDevStore;
}

/** ST07 — the owner's chosen worlds (account-scoped, never device-scoped). */
export function devGetInterests(userId: string): string[] {
  return [...(interestsStore().get(userId) ?? [])];
}

export function devSetInterests(userId: string, worlds: string[]): string[] {
  const next = [...new Set(worlds)];
  interestsStore().set(userId, next);
  return [...next];
}

function blockedUserStore(): Map<string, Map<string, DevBlockedUserEntry>> {
  if (!globalForProfiles.__planchieBlockedUserDevStore) {
    globalForProfiles.__planchieBlockedUserDevStore = new Map();
  }
  return globalForProfiles.__planchieBlockedUserDevStore;
}

/** ST09 — block a user for the owner. Idempotent: an existing row is kept. */
export function devBlockUser(blockerId: string, blockedId: string): DevBlockedUserEntry {
  const s = blockedUserStore();
  let byBlocker = s.get(blockerId);
  if (!byBlocker) {
    byBlocker = new Map();
    s.set(blockerId, byBlocker);
  }
  const existing = byBlocker.get(blockedId);
  if (existing) return existing;
  const entry: DevBlockedUserEntry = { blockerId, blockedId, createdAt: Date.now() };
  byBlocker.set(blockedId, entry);
  return entry;
}

/** ST09 — un-block: hard delete of the row. Never restores membership. */
export function devUnblockUser(blockerId: string, blockedId: string): boolean {
  const byBlocker = blockedUserStore().get(blockerId);
  if (!byBlocker) return false;
  return byBlocker.delete(blockedId);
}

/** ST09 — the owner's blocked users, newest first. */
export function devListBlockedUsers(blockerId: string): DevBlockedUserEntry[] {
  const byBlocker = blockedUserStore().get(blockerId);
  if (!byBlocker) return [];
  return [...byBlocker.values()].sort((a, b) => b.createdAt - a.createdAt);
}

/** ST09 — is `blockedId` blocked by `blockerId`? */
export function devIsBlocked(blockerId: string, blockedId: string): boolean {
  return blockedUserStore().get(blockerId)?.has(blockedId) ?? false;
}

export function devResetProfileStore(): void {
  delete globalForProfiles.__planchieProfileDevStore;
  delete globalForProfiles.__planchiePhotoDevStore;
  delete globalForProfiles.__planchieStatusStampDevStore;
  delete globalForProfiles.__planchieProfileVisibilityDevStore;
  delete globalForProfiles.__planchieSearchHistoryDevStore;
  delete globalForProfiles.__planchieInterestsDevStore;
  delete globalForProfiles.__planchieBlockedUserDevStore;
}
