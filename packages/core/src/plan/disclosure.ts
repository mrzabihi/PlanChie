/**
 * Plan-level disclosure (owner directive 2026-12-13).
 *
 * A plan can hide two sensitive fields until a moment in time:
 *   - the exact address (`addressRevealAt`)
 *   - the online meeting/broadcast link (`meetingLinkRevealAt`)
 *
 * When the reveal instant is null the field is treated as "reveal at start":
 * it stays hidden until the plan's `startsAt`. This is a *server-side* gate —
 * the read-model must call these helpers before returning the value, so a
 * hidden field never reaches an unauthorized viewer's HTML or API response.
 * A browser timer is never the authority.
 *
 * Pure and dependency-free so it is unit-testable and safe to import anywhere.
 */

export interface RevealInput {
  /** The reveal instant, or null to fall back to `startsAt`. */
  revealAt: Date | null;
  /** The plan start; used when `revealAt` is null. */
  startsAt: Date | null;
  /** The current instant (injected for testability). */
  now: Date;
}

/**
 * Whether a time-gated field is currently visible.
 *
 * - A set `revealAt` in the past → visible.
 * - A set `revealAt` in the future → hidden.
 * - No `revealAt` but a `startsAt` → visible once the plan has started.
 * - Neither → hidden (nothing to anchor the reveal to; fail closed).
 */
export function isRevealedNow({ revealAt, startsAt, now }: RevealInput): boolean {
  const anchor = revealAt ?? startsAt;
  if (anchor === null) return false;
  return now.getTime() >= anchor.getTime();
}

/**
 * The instant a time-gated field becomes visible, for a UI countdown. Returns
 * null when there is no anchor (the field is hidden indefinitely).
 */
export function revealInstant({ revealAt, startsAt }: Omit<RevealInput, "now">): Date | null {
  return revealAt ?? startsAt;
}
