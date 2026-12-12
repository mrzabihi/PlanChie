import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * TOTP — RFC 6238 (time-based one-time password), HMAC-SHA1, 6 digits, 30s.
 * Self-contained (non-negotiable #14: no external auth service). The shared
 * secret is generated here and stored encrypted at rest by the DB adapter; in
 * dev mode it is kept in-memory only.
 */

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const STEP_SECONDS = 30;
const DIGITS = 6;

export function generateTotpSecret(bytes = 20): string {
  return base32Encode(randomBytes(bytes));
}

export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return out;
}

export function base32Decode(value: string): Buffer {
  const cleaned = value.replace(/=+$/, "").replace(/\s/g, "").toUpperCase();
  let bits = 0;
  let acc = 0;
  const out: number[] = [];
  for (const ch of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    acc = (acc << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((acc >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function hmacCounter(secret: Buffer, counter: number): Buffer {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  return createHmac("sha1", secret).update(buf).digest();
}

/** The 6-digit code for `timestampMs` (defaults to now). */
export function totpCode(secret: string, timestampMs: number = Date.now()): string {
  const counter = Math.floor(Math.floor(timestampMs / 1000) / STEP_SECONDS);
  const h = hmacCounter(base32Decode(secret), counter);
  const offset = h[h.length - 1]! & 0x0f;
  const binary =
    ((h[offset]! & 0x7f) << 24) |
    ((h[offset + 1]! & 0xff) << 16) |
    ((h[offset + 2]! & 0xff) << 8) |
    (h[offset + 3]! & 0xff);
  return (binary % 10 ** DIGITS).toString().padStart(DIGITS, "0");
}

export interface TotpVerifyOptions {
  /** How many steps before/after to accept (clock drift). Default 1. */
  window?: number;
  timestampMs?: number;
}

/** Constant-time TOTP verification across ±window steps. */
export function totpVerify(secret: string, code: string, options: TotpVerifyOptions = {}): boolean {
  const window = options.window ?? 1;
  const now = options.timestampMs ?? Date.now();
  if (!/^\d{6}$/.test(code)) return false;

  for (let step = -window; step <= window; step++) {
    const expected = totpCode(secret, now + step * STEP_SECONDS * 1000);
    if (safeEqualDigits(expected, code)) return true;
  }
  return false;
}

function safeEqualDigits(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}

export interface TotpProvisioningInput {
  secret: string;
  account: string;
  issuer: string;
}

/** otpauth:// URI for authenticator-app enrollment (QR or manual entry). */
export function totpProvisioningUri({ secret, account, issuer }: TotpProvisioningInput): string {
  const label = encodeURIComponent(`${issuer}:${account}`);
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: "SHA1",
    digits: String(DIGITS),
    period: String(STEP_SECONDS),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}
