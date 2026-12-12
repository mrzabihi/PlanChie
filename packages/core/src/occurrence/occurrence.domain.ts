import type { JoinPolicy } from "@planchie/db";
import { Occurrence } from "./occurrence.entity";

/**
 * Occurrence admission decisions (CIMO phase 2) — pure, testable, no DB.
 * The plan's join_policy (open/approval/invite_only) lives on the Plan, so we
 * take it as an input here; the occurrence supplies time/capacity/status.
 */

/** The state a user already holds toward this occurrence, if any. */
export type JoinRequestStatus = "pending" | "approved" | "rejected" | "withdrawn" | "expired" | "none";

export type AdmissionDecision =
  | { kind: "join" }
  | { kind: "request" }
  | { kind: "invite_required" }
  | { kind: "full" }
  | { kind: "closed" }
  | { kind: "already" };

/**
 * Decide what happens when a user (with existing request `existingStatus`)
 * asks to join an occurrence. Order matters: already-joined short-circuits,
 * then closed, then full, then the plan's join policy drives direct vs request
 * vs invite.
 */
export function decideAdmission(
  occ: Occurrence,
  joinPolicy: JoinPolicy,
  existingStatus: JoinRequestStatus,
  now: Date,
): AdmissionDecision {
  if (existingStatus === "pending" || existingStatus === "approved") return { kind: "already" };
  if (occ.isClosed() || occ.hasEnded(now)) return { kind: "closed" };
  if (occ.isFull()) return { kind: "full" };

  switch (joinPolicy) {
    case "open":
      return { kind: "join" };
    case "approval":
      return { kind: "request" };
    case "invite_only":
      return { kind: "invite_required" };
  }
}

export type ReserveResult =
  | { ok: true; seatsTaken: number }
  | { ok: false; reason: "full" | "closed" };

/**
 * Attempt to consume one seat. Pure counter logic: the DB CHECK constraint is
 * the authoritative backstop, but this encodes the rule so the usecase layer
 * can produce a friendly error before the write.
 */
export function tryReserveSeat(occ: Occurrence, now: Date): ReserveResult {
  if (occ.isClosed() || occ.hasEnded(now)) return { ok: false, reason: "closed" };
  if (occ.isFull()) return { ok: false, reason: "full" };
  return { ok: true, seatsTaken: occ.seatsTaken + 1 };
}
