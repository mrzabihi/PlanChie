import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Hashing helpers. ADR-0003 / ADR-0010.
 * - OTP: SHA-256 + pepper (short-lived, low entropy is fine with attempt limits).
 * - Session / invitation / ticket tokens: SHA-256 (high-entropy random tokens).
 * - Phone lookup: HMAC-SHA256 with pepper.
 * Never store raw tokens or OTPs.
 */

const PEPPER = process.env.OTP_PEPPER ?? "dev-pepper-change-me";

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function hmac(value: string, key = PEPPER): string {
  return createHmac("sha256", key).update(value).digest("hex");
}

/** Generate a high-entropy URL-safe token (for sessions, invitations, tickets). */
export function generateToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/** Generate a 6-digit OTP. */
export function generateOtp(): string {
  const n = randomBytes(4).readUInt32BE(0) % 1_000_000;
  return n.toString().padStart(6, "0");
}

/** Constant-time comparison of two hex digests. */
export function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  try {
    return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
  } catch {
    return false;
  }
}
