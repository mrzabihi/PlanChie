import { describe, it, expect } from "vitest";
import { Occurrence, type OccurrenceProps } from "../occurrence/occurrence.entity";
import { Order, type OrderProps } from "../order/order.entity";
import { Ticket } from "../check-in/check-in.entity";
import { computeOperationsSnapshot, type JoinRequestLite } from "./readmodel";

const NOW = new Date("2026-12-06T18:00:00.000Z");
const MIN = 60_000;

function occ(over: Partial<OccurrenceProps> = {}): Occurrence {
  return Occurrence.fromPersistence({
    id: "o1",
    planId: "p1",
    status: "scheduled",
    timezone: "Asia/Tehran",
    startsAt: null,
    endsAt: null,
    capacity: null,
    seatsTaken: 0,
    ...over,
  });
}

function order(over: Partial<OrderProps> = {}): Order {
  return Order.fromPersistence({
    id: "ord1",
    occurrenceId: null,
    status: "held",
    amount: 0,
    holdExpiresAt: null,
    ...over,
  });
}

function ticket(status: Ticket["status"] = "issued", id = "t1"): Ticket {
  return Ticket.fromPersistence({ id, occurrenceId: null, status, expiresAt: null });
}

function req(status: JoinRequestLite["status"] = "pending", ageMin = 5, id = "r1"): JoinRequestLite {
  return { id, occurrenceId: "o1", status, requestedAt: new Date(NOW.getTime() - ageMin * MIN) };
}

describe("computeOperationsSnapshot", () => {
  it("counts in-progress and about-to-start occurrences, ignoring closed ones", () => {
    const live = occ({ id: "live", startsAt: new Date(NOW.getTime() - 20 * MIN), endsAt: new Date(NOW.getTime() + 40 * MIN) });
    const soon = occ({ id: "soon", startsAt: new Date(NOW.getTime() + 30 * MIN) });
    const later = occ({ id: "later", startsAt: new Date(NOW.getTime() + 90 * MIN) });
    const closed = occ({ id: "closed", status: "cancelled", startsAt: new Date(NOW.getTime() - 10 * MIN) });
    const snap = computeOperationsSnapshot([live, soon, later, closed], [], [], [], NOW);
    expect(snap.inProgressOccurrences).toBe(1);
    expect(snap.aboutToStartOccurrences).toBe(1);
  });

  it("measures open requests and the age of the oldest", () => {
    const snap = computeOperationsSnapshot([], [], [], [req("pending", 75), req("pending", 10), req("approved", 200)], NOW);
    expect(snap.openJoinRequests).toBe(2);
    expect(snap.oldestOpenRequestAgeMinutes).toBe(75);
    // oldest ≥ 60min escalates the signal to warning
    expect(snap.signals.find((s) => s.id === "open-requests")?.severity).toBe("warning");
  });

  it("flags expired and near-expiry holds, and sums paid orders", () => {
    const expired = order({ id: "e", status: "held", holdExpiresAt: new Date(NOW.getTime() - MIN) });
    const near = order({ id: "n", status: "awaiting_payment", holdExpiresAt: new Date(NOW.getTime() + 10 * MIN) });
    const paid1 = order({ id: "p1", status: "paid", amount: 250_000 });
    const paid2 = order({ id: "p2", status: "paid", amount: 150_000 });
    const snap = computeOperationsSnapshot([], [expired, near, paid1, paid2], [], [], NOW);
    expect(snap.expiredHolds).toBe(1);
    expect(snap.holdsNearExpiry).toBe(1);
    expect(snap.paidOrders).toBe(2);
    expect(snap.paidAmountTomans).toBe(400_000);
    expect(snap.signals.find((s) => s.id === "expired-holds")?.severity).toBe("critical");
  });

  it("counts issued vs checked-in tickets and surfaces the unissued heuristic", () => {
    const issued = ticket("issued", "t1");
    const checkedIn = ticket("checked_in", "t2");
    const voided = ticket("voided", "t3");
    const snap = computeOperationsSnapshot([], [order({ id: "p", status: "paid", amount: 100 })], [issued, checkedIn, voided], [], NOW);
    expect(snap.issuedTickets).toBe(2);
    expect(snap.checkedInTickets).toBe(1);
    // 1 paid order, 2 issued → no unissued signal
    expect(snap.signals.find((s) => s.id === "possible-unissued-tickets")).toBeUndefined();
  });

  it("is empty and silent for an idle platform", () => {
    const snap = computeOperationsSnapshot([], [], [], [], NOW);
    expect(snap.inProgressOccurrences).toBe(0);
    expect(snap.paidAmountTomans).toBe(0);
    expect(snap.signals).toHaveLength(0);
  });
});
