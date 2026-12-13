/**
 * In-memory Ticket + CheckIn store for LOCAL DEVELOPMENT (no DB).
 *
 * Mirrors the plan/auth dev-stores: active only when `isDevNoDbMode()`.
 * Production always uses the real `ticket` / `check_in` tables, whose unique
 * indexes are the authoritative de-dup backstop. This store reproduces the
 * same invariants (one ticket per membership, one check-in per ticket) so the
 * scanner's race behaviour is testable locally.
 */
import { isDevNoDbMode } from "../dev-mode";

export interface DevTicket {
  id: string;
  planId: string;
  occurrenceId: string | null;
  membershipId: string;
  userId: string;
  credentialHash: string;
  signedCredential: string;
  status: "issued" | "checked_in" | "voided" | "expired";
  issuedAt: number;
  expiresAt: number | null;
}

export interface DevCheckIn {
  id: string;
  ticketId: string;
  userId: string;
  occurrenceId: string | null;
  method: "qr" | "manual";
  checkedInBy: string | null;
  checkedInAt: number;
}

interface DevTicketStore {
  tickets: Map<string, DevTicket>; // keyed by ticket id
  byMembership: Map<string, string>; // membershipId -> ticketId (one per membership)
  byCredentialHash: Map<string, string>; // credentialHash -> ticketId
  checkIns: Map<string, DevCheckIn>; // keyed by ticketId (one check-in per ticket)
}

const globalForTickets = globalThis as unknown as { __planchieDevTicketStore?: DevTicketStore };

function store(): DevTicketStore {
  if (!globalForTickets.__planchieDevTicketStore) {
    globalForTickets.__planchieDevTicketStore = {
      tickets: new Map(),
      byMembership: new Map(),
      byCredentialHash: new Map(),
      checkIns: new Map(),
    };
  }
  return globalForTickets.__planchieDevTicketStore;
}

export function devTicketsEnabled(): boolean {
  return isDevNoDbMode();
}

export function devGetTicket(id: string): DevTicket | null {
  return store().tickets.get(id) ?? null;
}

export function devGetTicketByMembership(membershipId: string): DevTicket | null {
  const id = store().byMembership.get(membershipId);
  return id ? (store().tickets.get(id) ?? null) : null;
}

export function devGetTicketByCredentialHash(hash: string): DevTicket | null {
  const id = store().byCredentialHash.get(hash);
  return id ? (store().tickets.get(id) ?? null) : null;
}

export function devListTicketsForUser(userId: string): DevTicket[] {
  return [...store().tickets.values()]
    .filter((t) => t.userId === userId)
    .sort((a, b) => b.issuedAt - a.issuedAt);
}

/** All tickets across every user (admin BI aggregation only). */
export function devListAllTickets(): DevTicket[] {
  return [...store().tickets.values()];
}

/** All check-ins across every ticket (admin BI aggregation only). */
export function devListAllCheckIns(): DevCheckIn[] {
  return [...store().checkIns.values()];
}

export function devInsertTicket(t: DevTicket): DevTicket {
  const s = store();
  s.tickets.set(t.id, t);
  s.byMembership.set(t.membershipId, t.id);
  s.byCredentialHash.set(t.credentialHash, t.id);
  return t;
}

export function devUpdateTicketStatus(id: string, status: DevTicket["status"]): void {
  const t = store().tickets.get(id);
  if (t) t.status = status;
}

export function devGetCheckIn(ticketId: string): DevCheckIn | null {
  return store().checkIns.get(ticketId) ?? null;
}

/**
 * Insert a check-in. Returns null if one already exists for this ticket —
 * reproducing the DB unique index so a double-scan cannot create two rows.
 */
export function devInsertCheckIn(c: DevCheckIn): DevCheckIn | null {
  const s = store();
  if (s.checkIns.has(c.ticketId)) return null;
  s.checkIns.set(c.ticketId, c);
  const t = s.tickets.get(c.ticketId);
  if (t) t.status = "checked_in";
  return c;
}

/** Test helper: wipe the store between cases. */
export function devResetTickets(): void {
  const s = store();
  s.tickets.clear();
  s.byMembership.clear();
  s.byCredentialHash.clear();
  s.checkIns.clear();
}
