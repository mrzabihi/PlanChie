import { describe, expect, it } from "vitest";
import { computeSettlement, type SaleFact, type SettlementInput } from "./settlement.domain";

const DAY = 24 * 60 * 60 * 1000;
const now = new Date("2026-12-14T12:00:00Z");

function sale(overrides: Partial<SaleFact> = {}): SaleFact {
  return {
    reference: "sale:1",
    hostShare: 9_000_000,
    recognizedAt: new Date(now.getTime() - 10 * DAY),
    planEndedAt: new Date(now.getTime() - 5 * DAY),
    confirmed: true,
    ...overrides,
  };
}

function input(overrides: Partial<SettlementInput> = {}): SettlementInput {
  return {
    sales: [sale()],
    refunds: [],
    alreadySettled: 0,
    riskReserve: 0,
    deductions: 0,
    holdPeriodMs: 3 * DAY,
    now,
    ...overrides,
  };
}

describe("computeSettlement — eligibility", () => {
  it("settles a confirmed sale after the hold period", () => {
    const res = computeSettlement(input());
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.settleable).toBe(9_000_000);
      expect(res.eligibleSaleCount).toBe(1);
    }
  });

  it("does not settle before the hold period elapses", () => {
    const res = computeSettlement(
      input({ sales: [sale({ planEndedAt: new Date(now.getTime() - 1 * DAY) })] }),
    );
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.settleable).toBe(0);
  });

  it("does not settle an unconfirmed sale", () => {
    const res = computeSettlement(input({ sales: [sale({ confirmed: false })] }));
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.settleable).toBe(0);
  });

  it("does not settle a sale whose plan has not ended", () => {
    const res = computeSettlement(input({ sales: [sale({ planEndedAt: null })] }));
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.settleable).toBe(0);
  });
});

describe("computeSettlement — duplicate-input safety", () => {
  it("counts a duplicated sale reference once (no inflated gross)", () => {
    const res = computeSettlement(input({ sales: [sale(), sale()] }));
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.eligibleGross).toBe(9_000_000);
      expect(res.eligibleSaleCount).toBe(1);
      expect(res.settleable).toBe(9_000_000);
    }
  });

  it("counts a duplicated refund reference once (no double deduction)", () => {
    const refund = { reference: "refund:1", hostShareReturned: 1_800_000, saleReference: "sale:1" };
    const res = computeSettlement(input({ refunds: [refund, refund] }));
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.refundsApplied).toBe(1_800_000);
      expect(res.settleable).toBe(9_000_000 - 1_800_000);
    }
  });
});

describe("computeSettlement — deductions", () => {
  it("subtracts refunds tied to eligible sales", () => {
    const res = computeSettlement(
      input({
        refunds: [{ reference: "refund:1", hostShareReturned: 1_800_000, saleReference: "sale:1" }],
      }),
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.refundsApplied).toBe(1_800_000);
      expect(res.settleable).toBe(9_000_000 - 1_800_000);
    }
  });

  it("ignores refunds on ineligible sales", () => {
    const res = computeSettlement(
      input({
        refunds: [{ reference: "refund:x", hostShareReturned: 5_000_000, saleReference: "sale:other" }],
      }),
    );
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.refundsApplied).toBe(0);
  });

  it("subtracts risk reserve and deductions once", () => {
    const res = computeSettlement(input({ riskReserve: 500_000, deductions: 300_000 }));
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.deductionsApplied).toBe(800_000);
      expect(res.settleable).toBe(9_000_000 - 800_000);
    }
  });

  it("subtracts prior settlements once", () => {
    const res = computeSettlement(input({ alreadySettled: 4_000_000 }));
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.settleable).toBe(5_000_000);
  });
});

describe("computeSettlement — negative balance", () => {
  it("reports a debt when deductions exceed the eligible gross", () => {
    const res = computeSettlement(input({ deductions: 10_000_000 }));
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.reason).toBe("negative_balance");
      expect(res.debt).toBe(1_000_000);
    }
  });
});

describe("computeSettlement — multiple sales", () => {
  it("sums eligible sales and counts them", () => {
    const res = computeSettlement(
      input({
        sales: [
          sale({ reference: "sale:1", hostShare: 9_000_000 }),
          sale({ reference: "sale:2", hostShare: 4_500_000 }),
          sale({ reference: "sale:3", hostShare: 1_000_000, confirmed: false }),
        ],
      }),
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.eligibleSaleCount).toBe(2);
      expect(res.settleable).toBe(13_500_000);
    }
  });
});
