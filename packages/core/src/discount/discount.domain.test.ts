import { describe, expect, it } from "vitest";
import {
  computeDiscountAmount,
  discountRejectionMessage,
  evaluateDiscount,
  isValidCodeFormat,
  normalizeCode,
  type DiscountCodeProps,
} from "./discount.domain";

/**
 * Discount code domain — pure money math and rule evaluation. These are the
 * authoritative rules the server re-runs inside the redemption transaction.
 */

function code(overrides: Partial<DiscountCodeProps> = {}): DiscountCodeProps {
  return {
    id: "disc_1",
    planId: "plan_1",
    code: "HALF50",
    kind: "percent",
    value: 50,
    maxDiscount: null,
    minOrder: 0,
    usageLimit: null,
    perUserLimit: null,
    usedCount: 0,
    status: "active",
    startsAt: null,
    expiresAt: null,
    ...overrides,
  };
}

const NOW = new Date("2026-12-13T12:00:00Z");

describe("normalizeCode / isValidCodeFormat", () => {
  it("upper-cases and trims", () => {
    expect(normalizeCode("  half50 ")).toBe("HALF50");
  });

  it("accepts letters, digits, dot, underscore up to 6 chars", () => {
    expect(isValidCodeFormat("A1._b2")).toBe(true);
    expect(isValidCodeFormat("ABC123")).toBe(true);
  });

  it("rejects 7+ chars, spaces, and symbols", () => {
    expect(isValidCodeFormat("ABCDEFG")).toBe(false);
    expect(isValidCodeFormat("AB C")).toBe(false);
    expect(isValidCodeFormat("AB-CD")).toBe(false);
    expect(isValidCodeFormat("")).toBe(false);
  });
});

describe("computeDiscountAmount", () => {
  it("computes a percentage with integer floor", () => {
    // 50% of 100_000 = 50_000
    expect(computeDiscountAmount({ kind: "percent", value: 50, maxDiscount: null }, 100_000)).toBe(
      50_000,
    );
    // 33% of 100 = 33 (floor of 33)
    expect(computeDiscountAmount({ kind: "percent", value: 33, maxDiscount: null }, 100)).toBe(33);
    // 33% of 101 = 33.33 → floor 33
    expect(computeDiscountAmount({ kind: "percent", value: 33, maxDiscount: null }, 101)).toBe(33);
  });

  it("caps a percentage at maxDiscount", () => {
    expect(
      computeDiscountAmount({ kind: "percent", value: 50, maxDiscount: 20_000 }, 100_000),
    ).toBe(20_000);
  });

  it("computes a fixed amount", () => {
    expect(computeDiscountAmount({ kind: "amount", value: 30_000, maxDiscount: null }, 100_000)).toBe(
      30_000,
    );
  });

  it("never exceeds the order amount", () => {
    expect(computeDiscountAmount({ kind: "amount", value: 500_000, maxDiscount: null }, 100_000)).toBe(
      100_000,
    );
  });

  it("returns 0 for a non-positive order", () => {
    expect(computeDiscountAmount({ kind: "percent", value: 50, maxDiscount: null }, 0)).toBe(0);
  });
});

describe("evaluateDiscount", () => {
  it("applies a valid percent code", () => {
    const r = evaluateDiscount({
      code: code(),
      orderAmount: 100_000,
      planId: "plan_1",
      userRedemptions: 0,
      now: NOW,
    });
    expect(r).toEqual({ ok: true, discountAmount: 50_000, payableAmount: 50_000 });
  });

  it("rejects a code for a different plan", () => {
    const r = evaluateDiscount({
      code: code(),
      orderAmount: 100_000,
      planId: "plan_2",
      userRedemptions: 0,
      now: NOW,
    });
    expect(r).toEqual({ ok: false, reason: "wrong_plan" });
  });

  it("rejects a disabled code", () => {
    const r = evaluateDiscount({
      code: code({ status: "disabled" }),
      orderAmount: 100_000,
      planId: "plan_1",
      userRedemptions: 0,
      now: NOW,
    });
    expect(r).toEqual({ ok: false, reason: "disabled" });
  });

  it("rejects before startsAt and at/after expiresAt", () => {
    const future = new Date("2026-12-14T00:00:00Z");
    const past = new Date("2026-12-12T00:00:00Z");
    expect(
      evaluateDiscount({
        code: code({ startsAt: future }),
        orderAmount: 100_000,
        planId: "plan_1",
        userRedemptions: 0,
        now: NOW,
      }),
    ).toEqual({ ok: false, reason: "not_started" });
    expect(
      evaluateDiscount({
        code: code({ expiresAt: past }),
        orderAmount: 100_000,
        planId: "plan_1",
        userRedemptions: 0,
        now: NOW,
      }),
    ).toEqual({ ok: false, reason: "expired" });
  });

  it("rejects when the global usage limit is reached", () => {
    const r = evaluateDiscount({
      code: code({ usageLimit: 5, usedCount: 5 }),
      orderAmount: 100_000,
      planId: "plan_1",
      userRedemptions: 0,
      now: NOW,
    });
    expect(r).toEqual({ ok: false, reason: "usage_limit_reached" });
  });

  it("rejects when the per-user limit is reached", () => {
    const r = evaluateDiscount({
      code: code({ perUserLimit: 1 }),
      orderAmount: 100_000,
      planId: "plan_1",
      userRedemptions: 1,
      now: NOW,
    });
    expect(r).toEqual({ ok: false, reason: "per_user_limit_reached" });
  });

  it("rejects below the minimum order", () => {
    const r = evaluateDiscount({
      code: code({ minOrder: 200_000 }),
      orderAmount: 100_000,
      planId: "plan_1",
      userRedemptions: 0,
      now: NOW,
    });
    expect(r).toEqual({ ok: false, reason: "below_min_order" });
  });
});

describe("discountRejectionMessage", () => {
  it("returns a Persian message for every reason", () => {
    const reasons = [
      "not_found",
      "disabled",
      "not_started",
      "expired",
      "usage_limit_reached",
      "per_user_limit_reached",
      "below_min_order",
      "wrong_plan",
    ] as const;
    for (const r of reasons) {
      const msg = discountRejectionMessage(r);
      expect(msg.length).toBeGreaterThan(0);
      // No Latin period or dash separators in user-facing Persian copy.
      expect(msg).not.toMatch(/[.\-–—]/);
    }
  });
});
