import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ACC } from "./accounts";
import { devResetLedger } from "./dev-store";
import {
  accountBalanceReport,
  listEntries,
  postEntry,
  postReversal,
} from "./ledger.usecase";
import {
  paymentReceivedEntry,
  refundPaidEntry,
  refundRecognizedEntry,
  saleRecognizedEntry,
  settlementPaidEntry,
  splitSale,
} from "./money-flow";

// These tests run in the no-DB dev mode (AUTH_DEV_MODE=1 forced per case).
const ENV_KEYS = ["NODE_ENV", "AUTH_DEV_MODE"] as const;
let saved: Record<string, string | undefined> = {};

beforeEach(() => {
  saved = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
  devResetLedger();
});

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

describe("ledger usecase — posting", () => {
  it("posts a balanced entry and reads it back", async () => {
    const res = await postEntry(paymentReceivedEntry({ reference: "payment:1", amount: 10_000_000 }));
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.duplicate).toBe(false);

    const entries = await listEntries();
    expect(entries).toHaveLength(1);
    expect(entries[0]!.reference).toBe("payment:1");
    expect(entries[0]!.lines).toHaveLength(2);
  });

  it("is idempotent on reference — a retry does not double-post", async () => {
    const entry = paymentReceivedEntry({ reference: "payment:1", amount: 10_000_000 });
    const first = await postEntry(entry);
    const second = await postEntry(entry);
    expect(first.ok && second.ok).toBe(true);
    if (first.ok && second.ok) {
      expect(second.duplicate).toBe(true);
      expect(second.entryId).toBe(first.entryId);
    }
    expect(await listEntries()).toHaveLength(1);
  });

  it("is idempotent under concurrent posts of the same reference (no double-post)", async () => {
    // Simulates a payment provider firing the same callback several times at
    // once. Exactly one entry must exist and every call must resolve to the
    // same entry id — never two journal rows for one payment.
    const entry = paymentReceivedEntry({ reference: "payment:race", amount: 5_000_000 });
    const results = await Promise.all([
      postEntry(entry),
      postEntry(entry),
      postEntry(entry),
      postEntry(entry),
    ]);
    expect(results.every((r) => r.ok)).toBe(true);
    const ids = new Set(results.map((r) => (r.ok ? r.entryId : "x")));
    expect(ids.size).toBe(1);
    expect(await listEntries()).toHaveLength(1);
  });

  it("rejects an unbalanced entry without writing", async () => {
    const res = await postEntry({
      reference: "bad",
      currency: "IRR",
      lines: [
        { accountCode: ACC.cash, debit: 100, credit: 0 },
        { accountCode: ACC.buyerCredit, debit: 0, credit: 90 },
      ],
    });
    expect(res.ok).toBe(false);
    expect(await listEntries()).toHaveLength(0);
  });
});

describe("ledger usecase — reversal", () => {
  it("posts a reversal that nets the original to zero", async () => {
    const split = splitSale(10_000_000, 0.1);
    const sale = saleRecognizedEntry({ reference: "sale:1", split });
    const posted = await postEntry(sale);
    expect(posted.ok).toBe(true);
    if (!posted.ok) return;

    const rev = await postReversal(sale, posted.entryId);
    expect(rev.ok).toBe(true);

    const balances = await accountBalanceReport();
    expect(balances.get(ACC.hostPayable)).toBe(0);
    expect(balances.get(ACC.platformRevenue)).toBe(0);
    expect(balances.get(ACC.buyerCredit)).toBe(0);
  });

  it("reversal is idempotent on its own reference", async () => {
    const split = splitSale(10_000_000, 0.1);
    const sale = saleRecognizedEntry({ reference: "sale:1", split });
    const posted = await postEntry(sale);
    if (!posted.ok) throw new Error("post failed");
    await postReversal(sale, posted.entryId);
    const again = await postReversal(sale, posted.entryId);
    expect(again.ok && again.duplicate).toBe(true);
    expect(await listEntries()).toHaveLength(2);
  });
});

describe("ledger usecase — full lifecycle", () => {
  it("payment → sale → settlement balances to platform revenue", async () => {
    const gross = 10_000_000;
    const split = splitSale(gross, 0.1);
    await postEntry(paymentReceivedEntry({ reference: "payment:1", amount: gross }));
    await postEntry(saleRecognizedEntry({ reference: "sale:1", split }));
    await postEntry(settlementPaidEntry({ reference: "settlement:1", amount: split.hostShare }));

    const balances = await accountBalanceReport();
    expect(balances.get(ACC.cash)).toBe(gross - split.hostShare);
    expect(balances.get(ACC.platformRevenue)).toBe(split.commission);
    expect(balances.get(ACC.hostPayable)).toBe(0);
  });

  it("payment → sale → refund → refund paid nets cash to zero", async () => {
    const gross = 10_000_000;
    const split = splitSale(gross, 0.1);
    await postEntry(paymentReceivedEntry({ reference: "payment:1", amount: gross }));
    await postEntry(saleRecognizedEntry({ reference: "sale:1", split }));
    await postEntry(
      refundRecognizedEntry({
        reference: "refund:1",
        refundAmount: gross,
        originalGross: gross,
        originalCommission: split.commission,
      }),
    );
    await postEntry(refundPaidEntry({ reference: "refund_paid:1", amount: gross }));

    const balances = await accountBalanceReport();
    expect(balances.get(ACC.cash)).toBe(0);
    expect(balances.get(ACC.refundPayable)).toBe(0);
    expect(balances.get(ACC.platformRevenue)).toBe(0);
  });

  it("a duplicate settlement callback does not double the host payout", async () => {
    const gross = 10_000_000;
    const split = splitSale(gross, 0.1);
    await postEntry(paymentReceivedEntry({ reference: "payment:1", amount: gross }));
    await postEntry(saleRecognizedEntry({ reference: "sale:1", split }));
    // Same settlement reference posted twice (a retried callback).
    await postEntry(settlementPaidEntry({ reference: "settlement:1", amount: split.hostShare }));
    await postEntry(settlementPaidEntry({ reference: "settlement:1", amount: split.hostShare }));

    const balances = await accountBalanceReport();
    // Host payable cleared exactly once; cash out exactly once.
    expect(balances.get(ACC.hostPayable)).toBe(0);
    expect(balances.get(ACC.cash)).toBe(gross - split.hostShare);
  });
});
