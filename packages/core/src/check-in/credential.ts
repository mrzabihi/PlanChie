/**
 * Ticket credential — the payload encoded in an admission QR.
 *
 * Design constraints (from the directive):
 *   • The QR must be a REAL, scannable, verifiable credential — not decorative.
 *   • It must contain NO PII: no name, phone, national id, address, price, or
 *     a permanent raw token. Only an opaque ticket id + a short signature.
 *   • It must be bound to one ticket/occurrence/participant and be revocable
 *     server-side (the server is the source of truth on every scan).
 *
 * Format: `PC1.<ticketId>.<sig>` where sig = base64url(HMAC-SHA256(secret,
 * "PC1." + ticketId)). The ticket id is a random UUID (unguessable); the HMAC
 * lets the scanner reject a forged/typo'd code before any DB lookup, while the
 * DB remains authoritative for status (voided/expired/used/wrong-occurrence).
 *
 * This is a symmetric HMAC, not Ed25519: the scanner is a trusted server
 * endpoint that already holds the secret, so a public-key signature buys
 * nothing here and would add key-management surface. If offline verification
 * is ever required, swap `sign`/`verify` for Ed25519 — the wire format and the
 * DB `signed_credential` column stay the same.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

const PREFIX = "PC1";

/** The secret used to sign ticket credentials. Env-only; never logged. */
function credentialSecret(): string {
  const secret = process.env.TICKET_CREDENTIAL_SECRET;
  if (secret && secret.length >= 16) return secret;
  // Dev fallback: a fixed, clearly-non-production secret so local flows work
  // without setup. Production MUST set TICKET_CREDENTIAL_SECRET.
  if (process.env.NODE_ENV !== "production") return "planchie-dev-ticket-secret-do-not-use-in-prod";
  throw new Error("TICKET_CREDENTIAL_SECRET is required in production");
}

function sign(ticketId: string): string {
  return createHmac("sha256", credentialSecret())
    .update(`${PREFIX}.${ticketId}`)
    .digest("base64url")
    .slice(0, 22);
}

/** Build the QR payload for a ticket id. */
export function buildTicketCredential(ticketId: string): string {
  return `${PREFIX}.${ticketId}.${sign(ticketId)}`;
}

export type ParsedCredential =
  | { ok: true; ticketId: string }
  | { ok: false; reason: "malformed" | "bad_signature" };

/**
 * Parse and verify a scanned credential. Rejects malformed input and a bad
 * signature BEFORE any DB access. A valid signature does NOT mean the ticket
 * is usable — status/occurrence/expiry are checked against the DB next.
 */
export function parseTicketCredential(raw: string): ParsedCredential {
  const parts = raw.trim().split(".");
  if (parts.length !== 3 || parts[0] !== PREFIX) return { ok: false, reason: "malformed" };
  const [, ticketId, sig] = parts;
  if (!ticketId || !sig) return { ok: false, reason: "malformed" };

  const expected = sign(ticketId);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false, reason: "bad_signature" };
  }
  return { ok: true, ticketId };
}

/** SHA-256 of the credential — stored in `ticket.credential_hash` for lookup. */
export function hashCredential(credential: string): string {
  return createHmac("sha256", credentialSecret()).update(credential).digest("hex");
}
