/**
 * National-ID encryption-at-rest (کد ملی). AES-256-GCM with a 32-byte key
 * read from `NATIONAL_ID_ENC_KEY` (base64) in the environment.
 *
 * Fail-closed: if the key is missing or malformed, `encryptNationalId`
 * returns null so the caller REJECTS the write rather than persisting
 * plaintext. There is no code path that stores the raw ID in production.
 *
 * Stored format: `v1$<iv-b64>$<ciphertext-b64>$<tag-b64>` — self-describing so
 * a future key rotation can be versioned without a destructive migration.
 */
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

function encKey(): Buffer | null {
  const b64 = process.env.NATIONAL_ID_ENC_KEY;
  if (!b64) return null;
  try {
    const buf = Buffer.from(b64, "base64");
    return buf.length === 32 ? buf : null;
  } catch {
    return null;
  }
}

export function encryptNationalId(raw: string): string | null {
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

export function decryptNationalId(stored: string): string | null {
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
