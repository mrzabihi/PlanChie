import { Invite } from "./invite.entity";

/**
 * Invite decision rules (JTBD J2) — pure, testable, no DB and no crypto.
 * The password comparison lives in the usecase layer (Node crypto + constant
 * time); here we only encode the *state* rules and the shell projection that
 * must never leak private fields.
 */

/**
 * The public shell handed to anyone who opens the invite URL. It deliberately
 * carries NOTHING beyond the lock state and a generic teaser: no plan title,
 * no cover, no time, no location, no capacity. Locked details are only ever
 * returned from the authorized path (after a valid AccessGrant).
 */
export interface InviteShell {
  id: string;
  locked: boolean;
  cancelled: boolean;
  expired: boolean;
  exhausted: boolean;
  teaser: string;
}

export function toShell(invite: Invite, now: number): InviteShell {
  return {
    id: invite.id,
    locked: invite.isLocked(),
    cancelled: invite.isCancelled(),
    expired: invite.isExpired(now),
    exhausted: invite.isExhausted(),
    teaser: invite.teaser,
  };
}

/** A reveal attempt decision: can full details be shown, and why not. */
export type RevealResult =
  | { ok: true }
  | { ok: false; reason: "cancelled" | "expired" | "exhausted" };

export function decideReveal(invite: Invite, now: number): RevealResult {
  if (invite.isCancelled()) return { ok: false, reason: "cancelled" };
  if (invite.isExpired(now)) return { ok: false, reason: "expired" };
  if (invite.isExhausted()) return { ok: false, reason: "exhausted" };
  return { ok: true };
}

/** The password must be a non-empty string (min length enforced at creation). */
export function isUsablePassword(value: unknown): value is string {
  return typeof value === "string" && value.length >= 4;
}
