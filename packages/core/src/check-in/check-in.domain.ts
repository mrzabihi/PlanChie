import { Ticket } from "./check-in.entity";

/**
 * Check-in decisions (CIMO phase 4) — pure, testable, no DB.
 * The DB unique index on check_in.ticket_id is the authoritative de-dup
 * backstop; this encodes the rules so the scanner produces a friendly verdict
 * before the write.
 */

export type CheckInDecision =
  | { kind: "allow" }
  | { kind: "already_checked_in" }
  | { kind: "voided" }
  | { kind: "expired" };

/** Decide whether a scan is allowed. Order: voided → already → expired → allow. */
export function decideCheckIn(ticket: Ticket, now: Date): CheckInDecision {
  if (ticket.isVoided()) return { kind: "voided" };
  if (ticket.isCheckedIn()) return { kind: "already_checked_in" };
  if (ticket.isExpired(now)) return { kind: "expired" };
  return { kind: "allow" };
}
