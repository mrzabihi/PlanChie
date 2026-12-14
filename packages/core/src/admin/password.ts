import { randomBytes, scrypt as _scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

/**
 * Admin password hashing (Admin Control Center, Phase 1).
 *
 * scrypt with a random per-password salt, stored self-describing so parameters
 * can be raised later without invalidating existing hashes:
 *
 *   `scrypt$N$r$p$<salt hex>$<key hex>`
 *
 * Never stores the plaintext password; verification is constant-time. This is
 * separate from the public platform's OTP flow — the admin signs in with a
 * username + password (+ TOTP), not a phone/OTP (owner requirement).
 */

const scrypt = promisify(_scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number },
) => Promise<Buffer>;

const N = 16384;
const r = 8;
const p = 1;
const KEY_LENGTH = 32;
const SALT_LENGTH = 16;

/**
 * SEC-H5 (backlog S07): ASVS 2.1.1 floor for the forced-change password and the
 * bootstrap secret. 15 characters — long enough that a passphrase is natural,
 * short enough to stay usable. Length is the primary strength control; we do
 * not impose composition rules (they push users toward predictable patterns).
 */
export const MIN_PASSWORD_LENGTH = 15;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const key = (await scrypt(password, salt, KEY_LENGTH, { N, r, p })) as Buffer;
  return `scrypt$${N}$${r}$${p}$${salt.toString("hex")}$${key.toString("hex")}`;
}

/** Constant-time verify. Returns false (never throws) on a malformed hash. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const n = Number(parts[1]);
  const rr = Number(parts[2]);
  const pp = Number(parts[3]);
  if (!Number.isInteger(n) || !Number.isInteger(rr) || !Number.isInteger(pp)) return false;
  const salt = Buffer.from(parts[4] ?? "", "hex");
  const expected = Buffer.from(parts[5] ?? "", "hex");
  if (salt.length === 0 || expected.length === 0) return false;

  let actual: Buffer;
  try {
    actual = (await scrypt(password, salt, expected.length, { N: n, r: rr, p: pp })) as Buffer;
  } catch {
    return false;
  }
  return timingSafeEqual(actual, expected);
}

/** A constant-time string compare for hex digests (mirrors auth/crypto.ts). */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  try {
    return timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
  } catch {
    return false;
  }
}
