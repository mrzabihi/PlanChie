/**
 * In-memory Experience Claim store for LOCAL DEVELOPMENT when no database is
 * available (PS05). Mirrors the `experience_claim` table closely enough for
 * the claim usecase: one ACTIVE claim per (user, plan) — a revoked claim frees
 * the slot so the member can answer again.
 *
 * Only active when `isDevNoDbMode()` is true (non-production + AUTH_DEV_MODE=1).
 * Lives on `globalThis` so it survives hot reloads within one dev process.
 */
import { isDevNoDbMode } from "../dev-mode";

export type ClaimStatus = "earned" | "skipped" | "deferred" | "revoked";
export type ClaimSource = "self_reported" | "host_confirmed";

export interface DevExperienceClaim {
  id: string;
  userId: string;
  planId: string;
  occurrenceId: string | null;
  status: ClaimStatus;
  source: ClaimSource;
  stampVersion: number;
  experienceEndsAt: string | null;
  confirmedAt: string | null;
  revokedAt: string | null;
  createdAt: number;
  updatedAt: number;
}

interface ClaimDevStore {
  claims: Map<string, DevExperienceClaim>;
}

const globalForClaim = globalThis as unknown as {
  __planchieClaimDevStore?: ClaimDevStore;
};

function store(): ClaimDevStore {
  if (!globalForClaim.__planchieClaimDevStore) {
    globalForClaim.__planchieClaimDevStore = { claims: new Map() };
  }
  return globalForClaim.__planchieClaimDevStore;
}

function devId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

export function isClaimDevMode(): boolean {
  return isDevNoDbMode();
}

/** The active (non-revoked) claim for (user, plan), or null. */
export function devFindActiveClaim(userId: string, planId: string): DevExperienceClaim | null {
  for (const c of store().claims.values()) {
    if (c.userId === userId && c.planId === planId && c.status !== "revoked") return c;
  }
  return null;
}

/** Owner-scoped read — never anyone else's claims. */
export function devListClaimsForUser(userId: string): DevExperienceClaim[] {
  return [...store().claims.values()]
    .filter((c) => c.userId === userId)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

/**
 * Insert a claim. Mirrors the partial unique index: if an active claim already
 * exists for (user, plan), the existing row is returned instead of a duplicate.
 */
export function devInsertClaim(input: {
  userId: string;
  planId: string;
  occurrenceId?: string | null;
  status: ClaimStatus;
  source?: ClaimSource;
  stampVersion?: number;
  experienceEndsAt?: string | null;
  confirmedAt?: string | null;
  now: number;
}): DevExperienceClaim {
  const existing = devFindActiveClaim(input.userId, input.planId);
  if (existing) return existing;
  const row: DevExperienceClaim = {
    id: devId("claim"),
    userId: input.userId,
    planId: input.planId,
    occurrenceId: input.occurrenceId ?? null,
    status: input.status,
    source: input.source ?? "self_reported",
    stampVersion: input.stampVersion ?? 1,
    experienceEndsAt: input.experienceEndsAt ?? null,
    confirmedAt: input.confirmedAt ?? null,
    revokedAt: null,
    createdAt: input.now,
    updatedAt: input.now,
  };
  store().claims.set(row.id, row);
  return row;
}

export function devUpdateClaim(
  id: string,
  patch: Partial<DevExperienceClaim>,
): DevExperienceClaim | null {
  const row = store().claims.get(id);
  if (!row) return null;
  Object.assign(row, patch);
  return row;
}

/** Test isolation: clear the in-memory claim store between cases. */
export function devResetClaimStore(): void {
  store().claims.clear();
}
