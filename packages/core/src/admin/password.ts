import { scrypt as _scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import * as argon2 from "argon2";

/**
 * Admin password hashing (Admin Control Center, Phase 1; P0-4 Argon2id).
 *
 * Current format: Argon2id at the OWASP Password Storage Cheat Sheet minimum
 * (`m=19456` KiB, `t=2`, `p=1`), stored as the standard PHC string:
 *
 *   `$argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>`
 *
 * Legacy format: scrypt (`N=16384, r=8, p=1`, 16-byte salt, 32-byte key),
 * stored self-describing as `scrypt$N$r$p$<salt hex>$<key hex>`. Legacy hashes
 * still verify; a successful login re-hashes them to Argon2id
 * (`needsPasswordRehash` → rehash-on-login), so no data migration is needed.
 *
 * Never stores the plaintext password; verification is constant-time (Argon2id
 * verify / `timingSafeEqual`). This is separate from the public platform's OTP
 * flow — the admin signs in with a username + password, not a phone/OTP.
 */

const scrypt = promisify(_scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number },
) => Promise<Buffer>;

/** OWASP Password Storage Cheat Sheet minimum for Argon2id. */
export const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const;

/**
 * SEC-H5 (backlog S07): ASVS 2.1.1 floor for the forced-change password and the
 * bootstrap secret. 15 characters — long enough that a passphrase is natural,
 * short enough to stay usable. Length is the primary strength control; we do
 * not impose composition rules (they push users toward predictable patterns).
 */
export const MIN_PASSWORD_LENGTH = 15;

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, ARGON2_OPTIONS);
}

function isArgon2Hash(stored: string): boolean {
  return stored.startsWith("$argon2");
}

async function verifyScrypt(password: string, stored: string): Promise<boolean> {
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

/** Constant-time verify. Returns false (never throws) on a malformed hash. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  if (isArgon2Hash(stored)) {
    try {
      return await argon2.verify(stored, password);
    } catch {
      return false;
    }
  }
  if (stored.startsWith("scrypt$")) return verifyScrypt(password, stored);
  return false;
}

/**
 * True when a stored hash should be upgraded after a successful login: a legacy
 * scrypt hash, or an Argon2id hash whose parameters are below the current
 * policy. Never throws.
 */
export function needsPasswordRehash(stored: string): boolean {
  if (isArgon2Hash(stored)) {
    try {
      return argon2.needsRehash(stored, ARGON2_OPTIONS);
    } catch {
      return false;
    }
  }
  return stored.startsWith("scrypt$");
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
