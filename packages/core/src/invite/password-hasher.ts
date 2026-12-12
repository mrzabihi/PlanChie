import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

/**
 * Password hashing for locked invites (JTBD J2).
 *
 * Production target is Argon2id (OWASP password-storage cheat sheet). Argon2id
 * requires a native module that is unavailable in this dev environment, so we
 * use Node's built-in scrypt — also OWASP-recommended, CPU/memory-hard, and a
 * deterministic fallback per the product's rule #14/#10 (no critical external
 * dependency; deterministic fallback always).
 *
 * The stored format is `scrypt$<salt-hex>$<hash-hex>` and every verify is
 * constant-time. The raw password never leaves this module and is never logged,
 * returned, or written to the client bundle.
 */

const KEYLEN = 64;
const ALGO = "scrypt";

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: string,
  keylen: number,
) => Promise<Buffer>;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const hash = await scryptAsync(password, salt, KEYLEN);
  return `${ALGO}$${salt}$${hash.toString("hex")}`;
}

export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== ALGO) return false;
  const [, salt, hashHex] = parts as [string, string, string];
  if (!salt || !hashHex) return false;

  const expected = Buffer.from(hashHex, "hex");
  if (expected.length !== KEYLEN) return false;

  const candidate = await scryptAsync(password, salt, KEYLEN);
  return timingSafeEqual(candidate, expected);
}
