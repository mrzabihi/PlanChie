/**
 * SE04 — session epoch: a monotonic counter bumped on every logout.
 *
 * A late response from account A (a search fetch, a profile read) must never
 * be applied after the session changed to account B. Every async client read
 * captures the epoch when it starts and checks `isSessionEpochCurrent` before
 * applying its result. Logout bumps the epoch, so any in-flight response from
 * the previous account is discarded even if it resolves after the switch.
 *
 * Pure and framework-free so the rule is unit-tested directly.
 */

let epoch = 0;

/** The current session epoch. */
export function currentSessionEpoch(): number {
  return epoch;
}

/** Bump the epoch — call on logout (and on any account switch). */
export function bumpSessionEpoch(): number {
  epoch += 1;
  return epoch;
}

/** True only when the epoch captured at request start is still current. */
export function isSessionEpochCurrent(captured: number): boolean {
  return captured === epoch;
}

/** Test-only reset. */
export function resetSessionEpoch(): void {
  epoch = 0;
}
