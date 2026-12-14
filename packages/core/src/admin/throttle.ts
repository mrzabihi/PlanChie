import { eq } from "drizzle-orm";
import { adminLoginThrottle, db } from "@planchie/db";
import { devClearThrottle, devGetThrottle, devSetThrottle, isAdminDevMode } from "./dev-store";

/**
 * Login throttle + account lockout (SEC-H3 / backlog S05).
 *
 * Two independent buckets guard a login attempt:
 *   - per canonical username  → stops password guessing against one account
 *   - per client IP hash      → stops spraying many usernames from one source
 *
 * A bucket trips after `MAX_FAILURES` failures inside `WINDOW_MS`; the lock
 * duration doubles with each successive trip (exponential backoff, capped).
 * A successful login clears the username bucket (the IP bucket decays on its
 * own window so one success cannot whitelist an attacker's address).
 *
 * The policy is pure and unit-tested; the storage is dev-store (no DB) or a
 * Postgres table, mirroring every other admin usecase.
 */

export const MAX_FAILURES = 5;
export const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
export const BASE_LOCK_MS = 5 * 60 * 1000; // 5 minutes
export const MAX_LOCK_MS = 60 * 60 * 1000; // 1 hour cap

export interface ThrottleState {
  failures: number[];
  lockedUntil: number | null;
}

export interface ThrottleDecision {
  allowed: boolean;
  /** Milliseconds until the lock lifts (0 when allowed). */
  retryAfterMs: number;
}

/** Pure: prune the window, then decide whether the attempt is allowed. */
export function evaluateThrottle(state: ThrottleState | null, now: number): ThrottleDecision {
  if (!state) return { allowed: true, retryAfterMs: 0 };
  if (state.lockedUntil !== null && state.lockedUntil > now) {
    return { allowed: false, retryAfterMs: state.lockedUntil - now };
  }
  return { allowed: true, retryAfterMs: 0 };
}

/**
 * Pure: record a failure and return the next state. When the in-window failure
 * count reaches the threshold, the bucket locks; the lock duration doubles for
 * each additional failure beyond the threshold, capped at MAX_LOCK_MS.
 */
export function recordFailure(state: ThrottleState | null, now: number): ThrottleState {
  const failures = [...(state?.failures ?? []), now].filter((t) => now - t < WINDOW_MS);
  let lockedUntil = state?.lockedUntil ?? null;

  if (failures.length >= MAX_FAILURES) {
    const over = failures.length - MAX_FAILURES; // 0 on the first trip
    const lockMs = Math.min(BASE_LOCK_MS * 2 ** over, MAX_LOCK_MS);
    lockedUntil = now + lockMs;
  }
  return { failures, lockedUntil };
}

/** Pure: a successful login clears the bucket. */
export function recordSuccess(): ThrottleState {
  return { failures: [], lockedUntil: null };
}

// ── Storage ────────────────────────────────────────────────────────────────

async function readState(key: string): Promise<ThrottleState | null> {
  if (isAdminDevMode()) {
    const t = devGetThrottle(key);
    return t ? { failures: t.failures, lockedUntil: t.lockedUntil } : null;
  }
  const [row] = await db
    .select()
    .from(adminLoginThrottle)
    .where(eq(adminLoginThrottle.key, key))
    .limit(1);
  if (!row) return null;
  return {
    failures: row.failures.map((d) => d.getTime()),
    lockedUntil: row.lockedUntil ? row.lockedUntil.getTime() : null,
  };
}

async function writeState(key: string, state: ThrottleState): Promise<void> {
  if (isAdminDevMode()) {
    devSetThrottle(key, state);
    return;
  }
  const failures = state.failures.map((t) => new Date(t));
  const lockedUntil = state.lockedUntil ? new Date(state.lockedUntil) : null;
  await db
    .insert(adminLoginThrottle)
    .values({ key, failures, lockedUntil, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: adminLoginThrottle.key,
      set: { failures, lockedUntil, updatedAt: new Date() },
    });
}

async function clearState(key: string): Promise<void> {
  if (isAdminDevMode()) {
    devClearThrottle(key);
    return;
  }
  await db.delete(adminLoginThrottle).where(eq(adminLoginThrottle.key, key));
}

/** Check both buckets before verifying a password. */
export async function checkLoginAllowed(
  usernameKey: string,
  ipKey: string | null,
  now = Date.now(),
): Promise<ThrottleDecision> {
  const user = evaluateThrottle(await readState(`user:${usernameKey}`), now);
  if (!user.allowed) return user;
  if (ipKey) {
    const ip = evaluateThrottle(await readState(`ip:${ipKey}`), now);
    if (!ip.allowed) return ip;
  }
  return { allowed: true, retryAfterMs: 0 };
}

/** Record a failed attempt against both buckets. */
export async function recordLoginFailure(
  usernameKey: string,
  ipKey: string | null,
  now = Date.now(),
): Promise<void> {
  await writeState(`user:${usernameKey}`, recordFailure(await readState(`user:${usernameKey}`), now));
  if (ipKey) {
    await writeState(`ip:${ipKey}`, recordFailure(await readState(`ip:${ipKey}`), now));
  }
}

/** Clear the username bucket after a successful login. */
export async function recordLoginSuccess(usernameKey: string): Promise<void> {
  await clearState(`user:${usernameKey}`);
}

/** Test-only: reset a bucket (dev store). */
export async function resetThrottle(key: string): Promise<void> {
  await clearState(key);
}
