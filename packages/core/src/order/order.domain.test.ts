import { describe, it, expect } from "vitest";
import { Order, type OrderProps } from "./order.entity";
import { canTransition, decideRefund } from "./order.domain";

const now = new Date("2026-12-06T20:00:00+03:30");

function order(overrides: Partial<OrderProps> = {}): Order {
  return Order.fromPersistence({
    id: "o1",
    occurrenceId: "occ1",
    status: "created",
    amount: 100000,
    holdExpiresAt: new Date("2026-12-06T20:10:00+03:30"),
    ...overrides,
  });
}

describe("Order entity", () => {
  it("hold expiry", () => {
    expect(order({ holdExpiresAt: new Date("2026-12-06T19:59:00+03:30") }).isHoldExpired(now)).toBe(
      true,
    );
    expect(order({ holdExpiresAt: new Date("2026-12-06T20:01:00+03:30") }).isHoldExpired(now)).toBe(
      false,
    );
    expect(order({ holdExpiresAt: null }).isHoldExpired(now)).toBe(false);
  });
});

describe("canTransition", () => {
  it("happy path to paid", () => {
    expect(canTransition("created", "held")).toBe(true);
    expect(canTransition("held", "awaiting_payment")).toBe(true);
    expect(canTransition("awaiting_payment", "paid")).toBe(true);
    expect(canTransition("paid", "fulfilled")).toBe(true);
  });

  it("reconciliation path", () => {
    expect(canTransition("awaiting_payment", "reconciliation_required")).toBe(true);
    expect(canTransition("reconciliation_required", "paid")).toBe(true);
  });

  it("refund only from paid", () => {
    expect(canTransition("paid", "refunded")).toBe(true);
    expect(canTransition("paid", "partially_refunded")).toBe(true);
    expect(canTransition("created", "refunded")).toBe(false);
    expect(canTransition("held", "refunded")).toBe(false);
  });

  it("no self-loop, no illegal jumps", () => {
    expect(canTransition("paid", "paid")).toBe(false);
    expect(canTransition("created", "paid")).toBe(false);
    expect(canTransition("held", "paid")).toBe(false);
    expect(canTransition("paid", "cancelled")).toBe(false);
  });

  it("terminal states have no outgoing", () => {
    for (const t of ["fulfilled", "failed", "expired", "cancelled", "refunded", "partially_refunded"] as const) {
      expect(canTransition(t, "paid")).toBe(false);
      expect(canTransition(t, "fulfilled")).toBe(false);
    }
  });
});

describe("decideRefund", () => {
  it("full vs partial", () => {
    expect(decideRefund(order({ status: "paid", amount: 100000 }), 100000)).toEqual({
      ok: true,
      kind: "full",
    });
    expect(decideRefund(order({ status: "paid", amount: 100000 }), 40000)).toEqual({
      ok: true,
      kind: "partial",
    });
  });

  it("rejects non-paid, invalid and over-refund", () => {
    expect(decideRefund(order({ status: "created" }), 10000)).toEqual({
      ok: false,
      reason: "not_paid",
    });
    expect(decideRefund(order({ status: "paid" }), 0)).toEqual({
      ok: false,
      reason: "invalid_amount",
    });
    expect(decideRefund(order({ status: "paid", amount: 100000 }), 100001)).toEqual({
      ok: false,
      reason: "over_refund",
    });
  });
});
