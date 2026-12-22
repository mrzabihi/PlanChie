import { hmac, safeEqualHex } from "./crypto";

/**
 * ST08 — fresh authentication for sensitive account actions.
 *
 * Deleting an account is irreversible, so a long-lived session alone is not
 * enough: the user must re-verify a one-time code within a short window. The
 * proof is a stateless HMAC-signed token bound to the user id and an expiry,
 * stored in an HttpOnly cookie. No database table is needed and the token
 * cannot be forged or replayed for another user.
 */

export const REAUTH_TTL_MS = 10 * 60 * 1000; // 10 minutes

function reauthSecret(): string {
  const secret =
    process.env.REAUTH_SECRET ??
    process.env.OTP_SECRET ??
    process.env.OTP_PEPPER;
  if (secret && !secret.includes("change-me")) return secret;
  // Fail closed in production: a reauth proof signed with a committed dev
  // fallback would be forgeable. Dev/test keep the deterministic fallback.
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "REAUTH_SECRET (or OTP_SECRET / OTP_PEPPER) must be set to a real secret in production",
    );
  }
  return "dev-reauth-secret-change-me";
}

function sign(payload: string): string {
  return hmac(payload, reauthSecret());
}

/** Issue a fresh-auth proof for one user. */
export function issueReauthToken(userId: string, now = Date.now()): string {
  const exp = now + REAUTH_TTL_MS;
  const payload = `${userId}.${exp}`;
  return `${payload}.${sign(payload)}`;
}

/**
 * Verify a fresh-auth proof. Returns true only when the signature is valid,
 * the token is unexpired, and it was issued for THIS user.
 */
export function verifyReauthToken(
  token: string | null | undefined,
  userId: string,
  now = Date.now(),
): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [tokenUserId, expRaw, sig] = parts;
  if (!tokenUserId || !expRaw || !sig) return false;
  if (tokenUserId !== userId) return false;
  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || exp <= now) return false;
  return safeEqualHex(sig, sign(`${tokenUserId}.${expRaw}`));
}
