/**
 * In-memory Reputation store for LOCAL DEVELOPMENT when no database is
 * available. Mirrors the plan/passport dev stores: ONLY active when
 * `isDevNoDbMode()` is true. Lives on `globalThis` so it survives hot reloads.
 */
import { isDevNoDbMode } from "../dev-mode";
import type { AnyRating } from "./types";

interface ReputationDevStore {
  ratings: Map<string, AnyRating>;
}

const globalForReputation = globalThis as unknown as {
  __planchieReputationDevStore?: ReputationDevStore;
};

function store(): ReputationDevStore {
  if (!globalForReputation.__planchieReputationDevStore) {
    globalForReputation.__planchieReputationDevStore = { ratings: new Map() };
  }
  return globalForReputation.__planchieReputationDevStore;
}

export function isReputationDevMode(): boolean {
  return isDevNoDbMode();
}

/** Upsert by the identity's natural key so a re-submit updates, never duplicates. */
export function devUpsertRating(rating: AnyRating): AnyRating {
  const key = naturalKey(rating);
  const existing = store().ratings.get(key);
  if (existing) {
    const merged = { ...existing, ...rating, id: existing.id, createdAt: existing.createdAt };
    store().ratings.set(key, merged);
    return merged;
  }
  store().ratings.set(key, rating);
  return rating;
}

export function devGetRating(key: string): AnyRating | undefined {
  return store().ratings.get(key);
}

export function devListRatings(): AnyRating[] {
  return [...store().ratings.values()];
}

export function devListRatingsForTarget(
  identity: AnyRating["identity"],
  targetId: string,
): AnyRating[] {
  return devListRatings().filter((r) => {
    if (r.identity !== identity) return false;
    if (r.identity === "experience") return r.planId === targetId;
    if (r.identity === "organizer") return r.organizerId === targetId;
    return r.channelId === targetId;
  });
}

export function devListRatingsByRater(raterId: string): AnyRating[] {
  return devListRatings().filter((r) => r.raterId === raterId);
}

export function devSetRatingStatus(key: string, status: AnyRating["status"]): AnyRating | undefined {
  const existing = store().ratings.get(key);
  if (!existing) return undefined;
  const next = { ...existing, status };
  store().ratings.set(key, next);
  return next;
}

/** Test-only: clear the in-memory store so cases don't leak into each other. */
export function devResetRatings(): void {
  store().ratings.clear();
}

/** The natural key per identity — mirrors the DB unique indexes. */
export function naturalKey(r: AnyRating): string {
  if (r.identity === "experience") return `experience:${r.raterId}:${r.planId}`;
  if (r.identity === "organizer")
    return `organizer:${r.raterId}:${r.organizerId}:${r.planId ?? ""}`;
  return `group:${r.raterId}:${r.channelId}:${r.planId ?? ""}`;
}
