/**
 * ST05 — secure login-method change: pure helpers.
 *
 * Kept free of node/db imports so the normalization and masking rules are
 * trivially unit-testable and safe to import from a client bundle.
 *
 * A login identifier is either an email address or a phone number. Phone
 * numbers are normalized Iran-first to E.164 (`+98…`) so the same number typed
 * as `0912…`, `912…`, `+98912…` or `0098912…` always hashes to the same value.
 */

export type LoginIdentifierKind = "email" | "phone";

export interface NormalizedIdentifier {
  kind: LoginIdentifierKind;
  /** Canonical form used for hashing and storage. */
  canonical: string;
}

/** Pragmatic email shape check (RFC-lite): local@domain.tld, no spaces. */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function toAsciiDigits(input: string): string {
  return input
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

/**
 * Normalize a raw login identifier. Returns null when the value is neither a
 * valid email nor a plausible phone number — callers reject the write.
 */
export function normalizeLoginIdentifier(raw: string): NormalizedIdentifier | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.includes("@")) {
    const email = trimmed.toLowerCase();
    if (email.length > 254 || !EMAIL_RE.test(email)) return null;
    return { kind: "email", canonical: email };
  }

  const ascii = toAsciiDigits(trimmed);
  const hasPlus = ascii.startsWith("+");
  let digits = ascii.replace(/[^\d]/g, "");
  if (!digits) return null;
  if (digits.startsWith("00")) digits = digits.slice(2);

  // Iran-first normalization: 09xxxxxxxxx / 9xxxxxxxxx → +989xxxxxxxxx
  if (!hasPlus) {
    if (digits.length === 11 && digits.startsWith("09")) digits = `98${digits.slice(1)}`;
    else if (digits.length === 10 && digits.startsWith("9")) digits = `98${digits}`;
  }

  if (digits.length < 8 || digits.length > 15) return null;
  return { kind: "phone", canonical: `+${digits}` };
}

/** Mask an identifier for display in alerts and confirmations. */
export function maskLoginIdentifier(n: NormalizedIdentifier): string {
  if (n.kind === "email") {
    const [local, domain] = n.canonical.split("@");
    if (!local || !domain) return n.canonical;
    return `${local.slice(0, 1)}•••@${domain}`;
  }
  const digits = n.canonical.replace(/[^\d]/g, "");
  if (digits.length < 7) return n.canonical;
  return `+${digits.slice(0, 3)} ••• ${digits.slice(-4)}`;
}

/** The OTP delivery channel for an identifier kind. */
export function channelForIdentifier(kind: LoginIdentifierKind): "sms" | "email" {
  return kind === "email" ? "email" : "sms";
}

/** Deterministic dedupe key for the security alert (one per change). */
export function loginMethodChangedDedupeKey(userId: string, changedAt: number): string {
  return `login_method_changed:${userId}:${changedAt}`;
}
