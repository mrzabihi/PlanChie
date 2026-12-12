import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { AppError } from "@planchie/shared";

/**
 * TOTP secret encryption at rest (Admin Control Center, Phase 1).
 *
 * The TOTP shared secret is as sensitive as a password: if the DB leaks, a
 * plaintext secret lets an attacker mint valid codes. In production it is
 * AES-256-GCM encrypted with a key from `ADMIN_TOTP_KEY` (32 bytes, hex or
 * base64url). The key lives only in the environment / secret manager — never
 * in code, Git, or logs.
 *
 * The dev (no-DB) path never calls this module; it keeps the secret in process
 * memory only. There is no plaintext-at-rest fallback.
 */

function aesKey(): Buffer {
  const raw = process.env.ADMIN_TOTP_KEY;
  if (!raw) {
    throw new AppError("INTERNAL", "کلید رمزنگاری TOTP (ADMIN_TOTP_KEY) تنظیم نشده است.");
  }
  if (/^[0-9a-fA-F]{64}$/.test(raw)) return Buffer.from(raw, "hex");
  const b64 = Buffer.from(raw, "base64url");
  if (b64.length === 32) return b64;
  throw new AppError(
    "INTERNAL",
    "ADMIN_TOTP_KEY نامعتبر است؛ باید ۳۲ بایت (۶۴ کاراکتر hex یا base64url) باشد.",
  );
}

export function encryptTotpSecret(plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", aesKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("base64url")}:${tag.toString("base64url")}:${ciphertext.toString("base64url")}`;
}

export function decryptTotpSecret(encoded: string): string {
  const [version, ivB64, tagB64, ctB64] = encoded.split(":");
  if (version !== "v1" || !ivB64 || !tagB64 || !ctB64) {
    throw new AppError("INTERNAL", "رکورد TOTP ذخیره‌شده خراب است.");
  }
  const decipher = createDecipheriv("aes-256-gcm", aesKey(), Buffer.from(ivB64, "base64url"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(ctB64, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}
