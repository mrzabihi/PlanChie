import { describe, expect, it } from "vitest";
import { ACCOUNT_MAP, ACC } from "./accounts";
import {
  accountBalances,
  reverseEntry,
  totals,
  validateEntry,
  type JournalEntryInput,
} from "./ledger.domain";
import {
  paymentReceivedEntry,
  refundPaidEntry,
  refundRecognizedEntry,
  saleRecognizedEntry,
  settlementPaidEntry,
  splitSale,
} from "./money-flow";

describe("ledger — double-entry invariants", () => {
  it("accepts a balanced two-line entry", () => {
    const entry = paymentReceivedEntry({ reference: "payment:1", amount: 10_000_000 });
    expect(validateEntry(entry, ACCOUNT_MAP)).toEqual({ ok: true });
  });

  it("rejects an unbalanced entry", () => {
    const entry: JournalEntryInput = {
      reference: "x",
      currency: "IRR",
      lines: [
        { accountCode: ACC.cash, debit: 100, credit: 0 },
        { accountCode: ACC.buyerCredit, debit: 0, credit: 90 },
      ],
    };
    const res = validateEntry(entry, ACCOUNT_MAP);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("unbalanced");
  });

  it("rejects an empty entry", () => {
    const res = validateEntry({ reference: "x", currency: "IRR", lines: [] }, ACCOUNT_MAP);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("empty_entry");
  });

  it("rejects a line with both debit and credit", () => {
    const entry: JournalEntryInput = {
      reference: "x",
      currency: "IRR",
      lines: [
        { accountCode: ACC.cash, debit: 100, credit: 100 },
        { accountCode: ACC.buyerCredit, debit: 0, credit: 100 },
      ],
    };
    const res = validateEntry(entry, ACCOUNT_MAP);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("both_sides");
  });

  it("rejects a fractional amount (Rial is integer)", () => {
    const entry: JournalEntryInput = {
      reference: "x",
      currency: "IRR",
      lines: [
        { accountCode: ACC.cash, debit: 100.5, credit: 0 },
        { accountCode: ACC.buyerCredit, debit: 0, credit: 100.5 },
      ],
    };
    const res = validateEntry(entry, ACCOUNT_MAP);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("invalid_amount");
  });

  it("rejects a currency mismatch against the account", () => {
    const entry: JournalEntryInput = {
      reference: "x",
      currency: "USD",
      lines: [
        { accountCode: ACC.cash, debit: 100, credit: 0 },
        { accountCode: ACC.buyerCredit, debit: 0, credit: 100 },
      ],
    };
    const res = validateEntry(entry, ACCOUNT_MAP);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("currency_mismatch");
  });

  it("rejects an unknown account code (a typo must not post a balanced entry)", () => {
    const entry: JournalEntryInput = {
      reference: "x",
      currency: "IRR",
      lines: [
        { accountCode: "cas", debit: 100, credit: 0 },
        { accountCode: ACC.buyerCredit, debit: 0, credit: 100 },
      ],
    };
    const res = validateEntry(entry, ACCOUNT_MAP);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("unknown_account");
  });
});

describe("ledger — reversal", () => {
  it("a reversal is balanced and nets every account to zero", () => {
    const original = saleRecognizedEntry({
      reference: "sale:1",
      split: splitSale(10_000_000, 0.1),
    });
    const reversal = reverseEntry(original, "sale:1:reversal");
    expect(validateEntry(reversal, ACCOUNT_MAP)).toEqual({ ok: true });

    const balances = accountBalances([original, reversal], ACCOUNT_MAP);
    for (const [, bal] of balances) expect(bal).toBe(0);
  });
});

describe("money-flow — spec §7 contract example", () => {
  // 1,000,000 Toman = 10,000,000 Rial; 10% sample commission.
  const gross = 10_000_000;
  const split = splitSale(gross, 0.1);

  it("splits a 1,000,000 Toman sale at 10% into 900,000 host / 100,000 platform", () => {
    expect(split.commission).toBe(1_000_000); // 100,000 Toman
    expect(split.hostShare).toBe(9_000_000); // 900,000 Toman
    expect(split.tax).toBe(0);
    expect(split.commission + split.hostShare + split.tax).toBe(gross);
  });

  it("recognizes the sale as a balanced entry", () => {
    const entry = saleRecognizedEntry({ reference: "sale:1", split });
    expect(validateEntry(entry, ACCOUNT_MAP)).toEqual({ ok: true });
    const t = totals(entry.lines);
    expect(t.debit).toBe(t.credit);
  });

  it("refunds 200,000 Toman proportionally: host 720,000 / platform 80,000", () => {
    // Refund 2,000,000 Rial of a 10,000,000 Rial sale (20%).
    const refund = refundRecognizedEntry({
      reference: "refund:1",
      refundAmount: 2_000_000,
      originalGross: gross,
      originalCommission: split.commission,
    });
    expect(validateEntry(refund, ACCOUNT_MAP)).toEqual({ ok: true });

    // Commission returned = 20% of 1,000,000 = 200,000 Rial (20,000 Toman).
    // Host returned = 2,000,000 - 200,000 = 1,800,000 Rial (180,000 Toman).
    // Net host = 9,000,000 - 1,800,000 = 7,200,000 Rial = 720,000 Toman.
    // Net platform = 1,000,000 - 200,000 = 800,000 Rial = 80,000 Toman.
    const hostLine = refund.lines.find((l) => l.accountCode === ACC.hostPayable)!;
    const revLine = refund.lines.find((l) => l.accountCode === ACC.platformRevenue)!;
    expect(hostLine.debit).toBe(1_800_000);
    expect(revLine.debit).toBe(200_000);

    const netHost = split.hostShare - hostLine.debit;
    const netPlatform = split.commission - revLine.debit;
    expect(netHost).toBe(7_200_000); // 720,000 Toman
    expect(netPlatform).toBe(800_000); // 80,000 Toman
  });

  it("a full refund returns the whole sale to zero", () => {
    const refund = refundRecognizedEntry({
      reference: "refund:full",
      refundAmount: gross,
      originalGross: gross,
      originalCommission: split.commission,
    });
    const hostLine = refund.lines.find((l) => l.accountCode === ACC.hostPayable)!;
    const revLine = refund.lines.find((l) => l.accountCode === ACC.platformRevenue)!;
    expect(hostLine.debit).toBe(split.hostShare);
    expect(revLine.debit).toBe(split.commission);
  });

  it("rejects a refund larger than the original sale", () => {
    expect(() =>
      refundRecognizedEntry({
        reference: "refund:over",
        refundAmount: gross + 1,
        originalGross: gross,
        originalCommission: split.commission,
      }),
    ).toThrow();
  });
});

describe("money-flow — full lifecycle balances", () => {
  it("payment → sale → settlement leaves cash = host paid + platform revenue", () => {
    const gross = 10_000_000;
    const split = splitSale(gross, 0.1);
    const entries = [
      paymentReceivedEntry({ reference: "payment:1", amount: gross }),
      saleRecognizedEntry({ reference: "sale:1", split }),
      settlementPaidEntry({ reference: "settlement:1", amount: split.hostShare }),
    ];
    for (const e of entries) expect(validateEntry(e, ACCOUNT_MAP)).toEqual({ ok: true });

    const balances = accountBalances(entries, ACCOUNT_MAP);
    // Cash left in the platform = gross - host settlement = platform revenue.
    expect(balances.get(ACC.cash)).toBe(gross - split.hostShare);
    expect(balances.get(ACC.platformRevenue)).toBe(split.commission);
    expect(balances.get(ACC.hostPayable)).toBe(0);
    expect(balances.get(ACC.buyerCredit)).toBe(0);
  });

  it("payment → sale → refund → refund paid nets cash to zero", () => {
    const gross = 10_000_000;
    const split = splitSale(gross, 0.1);
    const entries = [
      paymentReceivedEntry({ reference: "payment:1", amount: gross }),
      saleRecognizedEntry({ reference: "sale:1", split }),
      refundRecognizedEntry({
        reference: "refund:1",
        refundAmount: gross,
        originalGross: gross,
        originalCommission: split.commission,
      }),
      refundPaidEntry({ reference: "refund_paid:1", amount: gross }),
    ];
    for (const e of entries) expect(validateEntry(e, ACCOUNT_MAP)).toEqual({ ok: true });

    const balances = accountBalances(entries, ACCOUNT_MAP);
    expect(balances.get(ACC.cash)).toBe(0);
    expect(balances.get(ACC.refundPayable)).toBe(0);
    expect(balances.get(ACC.hostPayable)).toBe(0);
    expect(balances.get(ACC.platformRevenue)).toBe(0);
  });
});

describe("splitSale — rounding", () => {
  it("parts always sum to the gross exactly", () => {
    for (const gross of [1, 3, 7, 99, 101, 999_999, 10_000_001]) {
      const s = splitSale(gross, 0.1, 0.09);
      expect(s.commission + s.hostShare + s.tax).toBe(gross);
    }
  });

  it("rejects a negative or fractional gross", () => {
    expect(() => splitSale(-1, 0.1)).toThrow();
    expect(() => splitSale(10.5, 0.1)).toThrow();
  });

  it("rejects a rate outside [0,1]", () => {
    expect(() => splitSale(100, 1.5)).toThrow();
    expect(() => splitSale(100, -0.1)).toThrow();
  });
});
