/**
 * In-memory Passport store for LOCAL DEVELOPMENT when no database is available.
 *
 * Mirrors the plan/auth dev stores: ONLY active when `isDevNoDbMode()` is true
 * (non-production + `AUTH_DEV_MODE=1`). The store lives on `globalThis` so it
 * survives hot reloads within one dev process; it holds no PII beyond the
 * owner-scoped stamp rows themselves.
 */
import { isDevNoDbMode } from "../dev-mode";
import { stampKey } from "./domain";
import type { PassportStamp } from "./types";

interface PassportDevStore {
  stamps: Map<string, PassportStamp>;
}

const globalForPassport = globalThis as unknown as {
  __planchiePassportDevStore?: PassportDevStore;
};

function store(): PassportDevStore {
  if (!globalForPassport.__planchiePassportDevStore) {
    globalForPassport.__planchiePassportDevStore = { stamps: new Map() };
  }
  return globalForPassport.__planchiePassportDevStore;
}

export function isPassportDevMode(): boolean {
  return isDevNoDbMode();
}

/**
 * Idempotent earn: the (user, plan) key guarantees at most one stamp, so a
 * second "stamp it" returns the existing stamp instead of creating a row.
 */
export function devEarnStamp(stamp: PassportStamp): PassportStamp {
  const key = stampKey(stamp.userId, stamp.planId);
  const existing = store().stamps.get(key);
  if (existing) return existing;
  store().stamps.set(key, stamp);
  return stamp;
}

/** Owner-scoped read — never anyone else's stamps. */
export function devListStamps(userId: string): PassportStamp[] {
  return [...store().stamps.values()].filter((s) => s.userId === userId);
}

/**
 * Admin-only read of the whole stamp ledger (dev/no-DB mode). This is the one
 * place that crosses the owner-scoped boundary — it must only ever be called
 * from a role-gated admin readmodel, never from a member-facing path.
 */
export function devListAllStamps(): PassportStamp[] {
  return [...store().stamps.values()];
}

/** Remove a stamp (PS05 revocation) — owner-scoped by the caller. */
export function devRemoveStamp(userId: string, planId: string): boolean {
  return store().stamps.delete(stampKey(userId, planId));
}

/** Test/dev only: reset the in-memory store between test cases. */
export function devResetPassportStore(): void {
  store().stamps.clear();
}
