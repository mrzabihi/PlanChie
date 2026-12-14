import { randomBytes } from "node:crypto";
import { Errors } from "@planchie/shared";
import { sha256 } from "../auth/crypto";
import {
  consumeRecoveryCode,
  countUnusedRecoveryCodes,
  findAdminById,
  replaceRecoveryCodes,
} from "./repository";
import { revokeAllAdminSessions } from "./session.usecase";
import { logAdminSecurityEvent } from "./security-event";

/**
 * Admin recovery codes (SEC-H2).
 *
 * An admin who loses their authenticator uses a single-use recovery code to
 * sign in. Codes are generated in a batch of 10, shown to the admin exactly
 * once, and stored only as SHA-256 hashes. Using a code revokes every session
 * (the account may be compromised) and marks the code used.
 *
 * Format: `PC-XXXX-XXXX-XXXX` (Crockford-ish base32, no ambiguous chars). The
 * plaintext is never persisted and never logged.
 */

export const RECOVERY_CODE_COUNT = 10;
const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I/O/0/1
const RECOVERY_GROUP = 4;
const RECOVERY_GROUPS = 3;

function randomRecoveryCode(): string {
  const bytes = randomBytes(RECOVERY_GROUP * RECOVERY_GROUPS);
  const chars: string[] = [];
  for (let i = 0; i < bytes.length; i++) {
    chars.push(RECOVERY_ALPHABET[bytes[i]! % RECOVERY_ALPHABET.length]!);
  }
  const groups: string[] = [];
  for (let g = 0; g < RECOVERY_GROUPS; g++) {
    groups.push(chars.slice(g * RECOVERY_GROUP, (g + 1) * RECOVERY_GROUP).join(""));
  }
  return `PC-${groups.join("-")}`;
}

/** Normalize a user-entered recovery code (strip spaces/dashes, upper-case). */
export function normalizeRecoveryCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[\s-]/g, "");
}

function hashRecoveryCode(code: string): string {
  return sha256(normalizeRecoveryCode(code));
}

export interface GeneratedRecoveryCodes {
  /** Plaintext codes — shown to the admin ONCE, never stored or logged. */
  codes: string[];
}

/**
 * Generate a fresh set of recovery codes for an admin, replacing any existing
 * ones. Requires the admin to be active. Returns the plaintext codes once.
 */
export async function generateRecoveryCodes(adminId: string): Promise<GeneratedRecoveryCodes> {
  const account = await findAdminById(adminId);
  if (!account) throw Errors.notFound("حساب ادمین");
  if (account.status !== "active") {
    throw Errors.conflict("فقط حساب فعال می‌تواند کد بازیابی بگیرد.");
  }

  const codes: string[] = [];
  const seen = new Set<string>();
  while (codes.length < RECOVERY_CODE_COUNT) {
    const code = randomRecoveryCode();
    if (seen.has(code)) continue; // astronomically unlikely, but be safe
    seen.add(code);
    codes.push(code);
  }

  await replaceRecoveryCodes(
    adminId,
    codes.map((c) => hashRecoveryCode(c)),
  );
  await logAdminSecurityEvent({
    adminId,
    event: "recovery_codes_generated",
    severity: "warning",
    meta: { count: codes.length },
  });

  return { codes };
}

/**
 * Consume a recovery code during login. Returns true if the code was valid and
 * unused (and is now used). On success, every session is revoked because the
 * account may have been compromised.
 */
export async function useRecoveryCode(adminId: string, rawCode: string): Promise<boolean> {
  const codeHash = hashRecoveryCode(rawCode);
  const consumed = await consumeRecoveryCode(adminId, codeHash);
  if (!consumed) return false;

  await revokeAllAdminSessions(adminId);
  await logAdminSecurityEvent({
    adminId,
    event: "recovery_code_used",
    severity: "critical",
    meta: {},
  });
  return true;
}

/** How many unused recovery codes an admin has left. */
export async function remainingRecoveryCodes(adminId: string): Promise<number> {
  return countUnusedRecoveryCodes(adminId);
}
