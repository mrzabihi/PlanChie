/**
 * Phone encryption-at-rest (ST05). AES-256-GCM with a 32-byte key read from
 * `PHONE_ENC_KEY` (base64) in the environment. Mirrors `profile/encryption.ts`.
 *
 * The phone is stored as a one-way HMAC (`phone_hash`) for lookup; `phone_enc`
 * is the recoverable copy used ONLY to address the previous authorized path
 * when the login method changes (a security alert to the old number).
 *
 * Fail-closed: if the key is missing or malformed, `encryptPhone` returns null
 * so the caller stores no recoverable copy rather than plaintext. There is no
 * code path that stores the raw phone in `phone_enc`.
 *
 * Stored format: `v1$<iv-b64>$<ciphertext-b64>$<tag-b64>`.
 */
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

function encKey(): Buffer | null {
  const b64 = process.env.PHONE_ENC_KEY;
  if (!b64) return null;
  try {
    const buf = Buffer.from(b64, "base64");
    return buf.length === 32 ? buf : null;
  } catch {
    return null;
  }
}

export function encryptPhone(raw: string): string | null {
  const key = encKey();
  if (!key) return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([cipher.update(raw, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64"), ct.toString("base64"), tag.toString("base64")].join(
    "$",
  );
}

export function decryptPhone(stored: string | null | undefined): string | null {
  if (!stored) return null;
  const key = encKey();
  if (!key) return null;
  const [v, ivB64, ctB64, tagB64] = stored.split("$");
  if (v !== "v1" || !ivB64 || !ctB64 || !tagB64) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64, "base64"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    return Buffer.concat([
      decipher.update(Buffer.from(ctB64, "base64")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    return null;
  }
}
