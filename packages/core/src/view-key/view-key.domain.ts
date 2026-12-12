import { ViewKey } from "./view-key.entity";

/**
 * ViewKey consumption decisions (CIMO phase 3) — pure, testable, no DB.
 * The code → hash comparison itself lives in the usecase/adapter layer (needs
 * Node crypto + constant-time compare); here we only encode the state rules.
 */

export type ConsumeResult =
  | { ok: true; usesCount: number }
  | { ok: false; reason: "revoked" | "expired" | "exhausted" };

/** Attempt to consume one use of a view key, applying the state guards. */
export function tryConsumeViewKey(key: ViewKey, now: Date): ConsumeResult {
  if (key.isRevoked()) return { ok: false, reason: "revoked" };
  if (key.isExpired(now)) return { ok: false, reason: "expired" };
  if (!key.canConsume(now)) return { ok: false, reason: "exhausted" };
  return { ok: true, usesCount: key.usesCount + 1 };
}

/** A 6-digit code is exactly six ASCII digits (the invitation-card format). */
export function isSixDigitCode(value: unknown): value is string {
  return typeof value === "string" && /^\d{6}$/.test(value);
}
