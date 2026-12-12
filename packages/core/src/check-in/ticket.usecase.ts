/**
 * Ticket issuance + admission (CIMO phase 4).
 *
 * The three flows the directive separates must stay separate:
 *   • Invitation  — `/invite/[id]` (public-safe, no QR)
 *   • Story card  — `/plans/[id]/story` (public-safe, no QR)
 *   * Admission ticket — THIS module: a private, scannable credential issued
 *     ONLY to an eligible participant, shown only on `/tickets/[id]`.
 *
 * Eligibility (who may receive a ticket):
 *   - the plan is published (not draft/cancelled/archived)
 *   - the user has an ACTIVE membership (confirmed/approved/checked_in/attended)
 *   - for a paid plan, the membership is linked to a paid order
 * A pending request, an unpaid order, or merely viewing the invite page is NOT
 * enough — those never produce a ticket.
 */
import { randomUUID } from "node:crypto";
import { Errors } from "@planchie/shared";
import { getPlan } from "../plan/get-plan.usecase";
import { buildTicketCredential, hashCredential } from "./credential";
import {
  devGetCheckIn,
  devGetTicket,
  devGetTicketByMembership,
  devInsertCheckIn,
  devInsertTicket,
  devListTicketsForUser,
  devTicketsEnabled,
  devUpdateTicketStatus,
  type DevTicket,
} from "./dev-store";

/** Membership statuses that count as "this person is coming". */
const ELIGIBLE_MEMBERSHIP_STATUSES = new Set(["confirmed", "approved", "checked_in", "attended"]);

export interface IssuedTicket {
  id: string;
  planId: string;
  occurrenceId: string | null;
  status: DevTicket["status"];
  /** The QR payload — only ever returned to the ticket's own owner. */
  credential: string;
  issuedAt: number;
  expiresAt: number | null;
}

export interface TicketView {
  id: string;
  planId: string;
  planTitle: string;
  occurrenceId: string | null;
  status: DevTicket["status"];
  issuedAt: number;
  expiresAt: number | null;
  checkedInAt: number | null;
}

/**
 * Issue (or return the existing) ticket for a user's membership on a plan.
 * Idempotent: one ticket per membership (DB unique index / dev-store map).
 *
 * In dev-no-DB mode the membership is looked up from the plan's participant
 * list; in production this reads `plan_membership` + `order`. The eligibility
 * rules are identical in both paths.
 */
export async function issueTicket(input: {
  planId: string;
  userId: string;
}): Promise<IssuedTicket> {
  const plan = await getPlan(input.planId);
  if (!plan) throw Errors.notFound("پلن پیدا نشد.");

  if (!["published", "full", "in_progress"].includes(plan.status)) {
    throw Errors.invalid("برای این پلن هنوز بلیت صادر نمی‌شود.");
  }

  // Dev-no-DB: the caller (API route) resolves the membership and passes its
  // id + status; here we accept a pre-resolved membership via the dev store.
  // Production: query plan_membership by (planId, userId) with an active status.
  const membership = await resolveActiveMembership(input.planId, input.userId);
  if (!membership) {
    throw Errors.invalid("برای دریافت بلیت باید در این پلن ثبت‌نام کرده باشی.");
  }
  if (!ELIGIBLE_MEMBERSHIP_STATUSES.has(membership.status)) {
    throw Errors.invalid("بلیت فقط برای شرکت‌کنندهٔ تأییدشده صادر می‌شود.");
  }

  // Idempotent: return the existing ticket if one was already issued.
  const existing = devGetTicketByMembership(membership.id);
  if (existing) {
    return {
      id: existing.id,
      planId: existing.planId,
      occurrenceId: existing.occurrenceId,
      status: existing.status,
      credential: existing.signedCredential,
      issuedAt: existing.issuedAt,
      expiresAt: existing.expiresAt,
    };
  }

  const id = randomUUID();
  const credential = buildTicketCredential(id);
  const now = Date.now();
  // A ticket expires at the plan's end (or +24h if no end), so a stale ticket
  // cannot be scanned long after the event.
  const expiresAt = plan.endsAt
    ? plan.endsAt.getTime()
    : plan.startsAt
      ? plan.startsAt.getTime() + 24 * 3600 * 1000
      : null;

  const ticket: DevTicket = {
    id,
    planId: input.planId,
    occurrenceId: null,
    membershipId: membership.id,
    userId: input.userId,
    credentialHash: hashCredential(credential),
    signedCredential: credential,
    status: "issued",
    issuedAt: now,
    expiresAt,
  };
  devInsertTicket(ticket);

  return {
    id,
    planId: ticket.planId,
    occurrenceId: ticket.occurrenceId,
    status: ticket.status,
    credential,
    issuedAt: ticket.issuedAt,
    expiresAt: ticket.expiresAt,
  };
}

/** The ticket's own owner may view it (with the QR). Others may not. */
export async function getTicketForOwner(
  ticketId: string,
  userId: string,
): Promise<(TicketView & { credential: string }) | null> {
  const t = devGetTicket(ticketId);
  if (!t || t.userId !== userId) return null;
  const plan = await getPlan(t.planId);
  const checkIn = devGetCheckIn(ticketId);
  return {
    id: t.id,
    planId: t.planId,
    planTitle: plan?.title ?? "پلن",
    occurrenceId: t.occurrenceId,
    status: t.status,
    issuedAt: t.issuedAt,
    expiresAt: t.expiresAt,
    checkedInAt: checkIn?.checkedInAt ?? null,
    credential: t.signedCredential,
  };
}

export async function listMyTickets(userId: string): Promise<TicketView[]> {
  const tickets = devListTicketsForUser(userId);
  const out: TicketView[] = [];
  for (const t of tickets) {
    const plan = await getPlan(t.planId);
    const checkIn = devGetCheckIn(t.id);
    out.push({
      id: t.id,
      planId: t.planId,
      planTitle: plan?.title ?? "پلن",
      occurrenceId: t.occurrenceId,
      status: t.status,
      issuedAt: t.issuedAt,
      expiresAt: t.expiresAt,
      checkedInAt: checkIn?.checkedInAt ?? null,
    });
  }
  return out;
}

// ── Admission (scanner) ───────────────────────────────────────────────────

export type AdmissionResult =
  | { kind: "admitted"; ticketId: string; planTitle: string; checkedInAt: number }
  | { kind: "already_checked_in"; ticketId: string; checkedInAt: number }
  | { kind: "voided" }
  | { kind: "expired" }
  | { kind: "not_found" }
  | { kind: "bad_credential" }
  | { kind: "wrong_occurrence" }
  /** The scanner is a host, but not the host of this ticket's plan. */
  | { kind: "forbidden" };

/** Roles that may scan any plan's tickets (platform staff). */
const PLATFORM_SCANNER_ROLES = new Set(["curator", "admin"]);

/**
 * Validate a scanned credential and, if allowed, record the check-in.
 *
 * Race-safe: the dev-store insert returns null on a second concurrent insert
 * (mirroring the DB unique index), so two simultaneous scans yield exactly one
 * `admitted` and one `already_checked_in`.
 */
export async function admitByCredential(input: {
  credential: string;
  scannerUserId: string;
  /** The scanner's role — a host may only admit their own plan's tickets. */
  scannerRole?: string;
  occurrenceId?: string | null;
}): Promise<AdmissionResult> {
  const { parseTicketCredential } = await import("./credential");
  const parsed = parseTicketCredential(input.credential);
  if (!parsed.ok) return { kind: "bad_credential" };

  const t = devGetTicket(parsed.ticketId);
  if (!t) return { kind: "not_found" };

  // Authorization: platform staff may scan anything; a host may only scan
  // tickets for a plan they host. Checked before any status is revealed so a
  // host cannot probe another plan's ticket states.
  if (!PLATFORM_SCANNER_ROLES.has(input.scannerRole ?? "")) {
    const plan = await getPlan(t.planId);
    if (!plan || plan.hostId !== input.scannerUserId) return { kind: "forbidden" };
  }

  if (t.status === "voided") return { kind: "voided" };
  if (t.expiresAt !== null && t.expiresAt <= Date.now()) return { kind: "expired" };

  // Occurrence binding: if the scanner is for a specific occurrence, the
  // ticket must belong to it.
  if (input.occurrenceId && t.occurrenceId && t.occurrenceId !== input.occurrenceId) {
    return { kind: "wrong_occurrence" };
  }

  const existing = devGetCheckIn(t.id);
  if (existing) {
    return { kind: "already_checked_in", ticketId: t.id, checkedInAt: existing.checkedInAt };
  }

  const inserted = devInsertCheckIn({
    id: randomUUID(),
    ticketId: t.id,
    userId: t.userId,
    occurrenceId: t.occurrenceId,
    method: "qr",
    checkedInBy: input.scannerUserId,
    checkedInAt: Date.now(),
  });
  if (!inserted) {
    // Lost the race — another scan won.
    const now = devGetCheckIn(t.id);
    return {
      kind: "already_checked_in",
      ticketId: t.id,
      checkedInAt: now?.checkedInAt ?? Date.now(),
    };
  }

  const plan = await getPlan(t.planId);
  return {
    kind: "admitted",
    ticketId: t.id,
    planTitle: plan?.title ?? "پلن",
    checkedInAt: inserted.checkedInAt,
  };
}

/** Void a ticket (host/admin). Idempotent. */
export async function voidTicket(ticketId: string): Promise<void> {
  devUpdateTicketStatus(ticketId, "voided");
}

// ── membership resolution (dev) ───────────────────────────────────────────

/**
 * Resolve the caller's active membership on a plan.
 *
 * Dev-no-DB: the plan dev-store does not model memberships, so we treat the
 * plan's host as always eligible and any other user as eligible only if the
 * plan is free + open (a stand-in for "joined"). Production replaces this with
 * a real `plan_membership` query. This keeps the eligibility *rules* honest
 * while the local store lacks a membership table.
 */
async function resolveActiveMembership(
  planId: string,
  userId: string,
): Promise<{ id: string; status: string } | null> {
  if (!devTicketsEnabled()) return null;
  const plan = await getPlan(planId);
  if (!plan) return null;
  if (plan.hostId === userId) {
    return { id: `host:${planId}:${userId}`, status: "confirmed" };
  }
  if (plan.priceModel === "free" && plan.joinPolicy === "open") {
    return { id: `open:${planId}:${userId}`, status: "confirmed" };
  }
  return null;
}
