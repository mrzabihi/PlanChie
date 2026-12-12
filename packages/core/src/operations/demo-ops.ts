import { Occurrence } from "../occurrence/occurrence.entity";
import { Order } from "../order/order.entity";
import { Ticket } from "../check-in/check-in.entity";
import { computeOperationsSnapshot, type OperationsSnapshot } from "./readmodel";

/**
 * Demo operations snapshot (CIMO phase 7) — a deterministic, clearly-labelled
 * constellation of occurrences/orders/tickets/requests so the admin panel has
 * honest sample data in dev/no-DB mode. Every item here is fictional; the UI
 * MUST badge it «نمونه/توسعه».
 */

const MIN = 60_000;

/** Build a sample snapshot around `now`. Deterministic (no random). */
export function demoOperationsSnapshot(now: Date = new Date()): OperationsSnapshot & { demo: true; source: "planchie-demo" } {
  const occurrences = [
    Occurrence.fromPersistence({
      id: "occ-live-1",
      planId: "plan-live",
      status: "scheduled",
      timezone: "Asia/Tehran",
      startsAt: new Date(now.getTime() - 30 * MIN),
      endsAt: new Date(now.getTime() + 60 * MIN),
      capacity: 20,
      seatsTaken: 18,
    }),
    Occurrence.fromPersistence({
      id: "occ-soon-1",
      planId: "plan-soon",
      status: "scheduled",
      timezone: "Asia/Tehran",
      startsAt: new Date(now.getTime() + 45 * MIN),
      endsAt: null,
      capacity: 12,
      seatsTaken: 12,
    }),
    Occurrence.fromPersistence({
      id: "occ-cancelled",
      planId: "plan-x",
      status: "cancelled",
      timezone: "Asia/Tehran",
      startsAt: new Date(now.getTime() + 10 * MIN),
      endsAt: null,
      capacity: null,
      seatsTaken: 0,
    }),
  ];

  const orders = [
    Order.fromPersistence({ id: "ord-paid-1", occurrenceId: "occ-live-1", status: "paid", amount: 250_000, holdExpiresAt: null }),
    Order.fromPersistence({ id: "ord-paid-2", occurrenceId: "occ-live-1", status: "paid", amount: 150_000, holdExpiresAt: null }),
    Order.fromPersistence({ id: "ord-hold-expired", occurrenceId: "occ-soon-1", status: "held", amount: 90_000, holdExpiresAt: new Date(now.getTime() - 5 * MIN) }),
    Order.fromPersistence({ id: "ord-hold-near", occurrenceId: "occ-soon-1", status: "awaiting_payment", amount: 90_000, holdExpiresAt: new Date(now.getTime() + 8 * MIN) }),
  ];

  const tickets = [
    Ticket.fromPersistence({ id: "tkt-issued-1", occurrenceId: "occ-live-1", status: "issued", expiresAt: null }),
    Ticket.fromPersistence({ id: "tkt-checked-1", occurrenceId: "occ-live-1", status: "checked_in", expiresAt: null }),
  ];

  const requests = [
    { id: "req-1", occurrenceId: "occ-live-1", status: "pending" as const, requestedAt: new Date(now.getTime() - 75 * MIN) },
    { id: "req-2", occurrenceId: "occ-soon-1", status: "pending" as const, requestedAt: new Date(now.getTime() - 12 * MIN) },
    { id: "req-3", occurrenceId: "occ-live-1", status: "approved" as const, requestedAt: new Date(now.getTime() - 200 * MIN) },
  ];

  const snapshot = computeOperationsSnapshot(occurrences, orders, tickets, requests, now);
  return { ...snapshot, demo: true, source: "planchie-demo" };
}
