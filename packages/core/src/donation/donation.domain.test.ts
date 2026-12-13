import { describe, expect, it } from "vitest";
import {
  DONATION_MAX,
  DONATION_MIN,
  donationRejectionMessage,
  supporterStampEligible,
  totalPaidDonations,
  validateDonation,
  type DonationIntentProps,
} from "./donation.domain";

/**
 * Donation intent — pure validation and the supporter-stamp rule. The charge
 * itself stays R5-gated, so no intent is ever `paid` in production today; these
 * tests pin the honest behaviour (a reward is never fabricated).
 */

describe("validateDonation", () => {
  it("accepts an amount within bounds", () => {
    expect(validateDonation(50_000)).toEqual({ ok: true, amount: 50_000, message: null });
  });

  it("accepts the exact min and max", () => {
    expect(validateDonation(DONATION_MIN).ok).toBe(true);
    expect(validateDonation(DONATION_MAX).ok).toBe(true);
  });

  it("rejects below the minimum", () => {
    expect(validateDonation(DONATION_MIN - 1)).toEqual({ ok: false, reason: "below_min" });
  });

  it("rejects above the maximum", () => {
    expect(validateDonation(DONATION_MAX + 1)).toEqual({ ok: false, reason: "above_max" });
  });

  it("rejects a non-integer amount", () => {
    expect(validateDonation(50_000.5)).toEqual({ ok: false, reason: "not_integer" });
  });

  it("trims a message and keeps a non-empty one", () => {
    expect(validateDonation(50_000, "  خسته نباشید  ")).toEqual({
      ok: true,
      amount: 50_000,
      message: "خسته نباشید",
    });
  });

  it("treats a whitespace-only message as null", () => {
    expect(validateDonation(50_000, "   ")).toEqual({ ok: true, amount: 50_000, message: null });
  });

  it("rejects an over-long message", () => {
    expect(validateDonation(50_000, "x".repeat(141))).toEqual({
      ok: false,
      reason: "message_too_long",
    });
  });
});

describe("donationRejectionMessage", () => {
  it("returns Persian copy with no Latin punctuation", () => {
    const reasons = ["below_min", "above_max", "not_integer", "message_too_long"] as const;
    for (const r of reasons) {
      const msg = donationRejectionMessage(r);
      expect(msg.length).toBeGreaterThan(0);
      expect(msg).not.toMatch(/[.\-–—]/);
    }
  });
});

function intent(overrides: Partial<DonationIntentProps> = {}): DonationIntentProps {
  return {
    id: "don_1",
    planId: "plan_1",
    userId: "user_1",
    amount: 50_000,
    currency: "IRR",
    status: "pending_payment",
    message: null,
    createdAt: new Date("2026-12-13T12:00:00Z"),
    ...overrides,
  };
}

describe("supporterStampEligible", () => {
  it("is false for a pending intent (payment not verified)", () => {
    expect(supporterStampEligible(intent({ status: "pending_payment" }))).toBe(false);
  });

  it("is false for a cancelled intent", () => {
    expect(supporterStampEligible(intent({ status: "cancelled" }))).toBe(false);
  });

  it("is true only for a paid intent with a positive amount", () => {
    expect(supporterStampEligible(intent({ status: "paid", amount: 50_000 }))).toBe(true);
    expect(supporterStampEligible(intent({ status: "paid", amount: 0 }))).toBe(false);
  });
});

describe("totalPaidDonations", () => {
  it("sums only paid intents", () => {
    const total = totalPaidDonations([
      intent({ id: "a", status: "paid", amount: 30_000 }),
      intent({ id: "b", status: "pending_payment", amount: 99_000 }),
      intent({ id: "c", status: "paid", amount: 20_000 }),
      intent({ id: "d", status: "cancelled", amount: 5_000 }),
    ]);
    expect(total).toBe(50_000);
  });

  it("is zero when nothing is paid", () => {
    expect(totalPaidDonations([intent({ status: "pending_payment" })])).toBe(0);
  });
});
