import { ACC } from "./accounts";
import type { JournalEntryInput, JournalLine } from "./ledger.domain";

/**
 * Money-flow entry builders (Phase 3). Each returns a balanced journal entry
 * for one business event. The commission rate is a SNAPSHOT taken at order time
 * and passed in — never read live here, so a later rate change cannot rewrite
 * history.
 *
 * Contract example (spec §7): a 1,000,000 Toman sale at a 10% sample rate is
 * 10,000,000 Rial; the host's initial share is 900,000 Toman (9,000,000 Rial).
 * A 200,000 Toman refund (2,000,000 Rial) returns commission proportionally,
 * leaving the host 720,000 Toman and the platform 80,000 Toman.
 */

/** Round half-up to the nearest integer Rial (no float drift on .5). */
function roundRial(n: number): number {
  return Math.round(n);
}

export interface SaleSplit {
  /** Total charged to the buyer, integer Rial. */
  gross: number;
  /** Platform commission, integer Rial. */
  commission: number;
  /** Host's share, integer Rial. */
  hostShare: number;
  /** Tax withheld, integer Rial (0 when no tax configured). */
  tax: number;
}

/**
 * Split a gross amount into commission / tax / host share using a snapshot
 * commission rate (0..1) and optional tax rate (0..1). Commission and tax are
 * each rounded once; the host share is the remainder so the parts always sum to
 * the gross exactly (no lost or invented Rial).
 */
export function splitSale(gross: number, commissionRate: number, taxRate = 0): SaleSplit {
  if (!Number.isInteger(gross) || gross < 0) {
    throw new Error("gross must be a non-negative integer (Rial)");
  }
  if (commissionRate < 0 || commissionRate > 1) {
    throw new Error("commissionRate must be within [0,1]");
  }
  if (taxRate < 0 || taxRate > 1) {
    throw new Error("taxRate must be within [0,1]");
  }
  const commission = roundRial(gross * commissionRate);
  const tax = roundRial(gross * taxRate);
  const hostShare = gross - commission - tax;
  if (hostShare < 0) {
    throw new Error("commission + tax exceed the gross amount");
  }
  return { gross, commission, hostShare, tax };
}

/**
 * Entry 1 — the buyer's payment is received (cash in, buyer credit up).
 * Reference: `payment:<paymentId>`.
 */
export function paymentReceivedEntry(input: {
  reference: string;
  amount: number;
  currency?: string;
}): JournalEntryInput {
  return {
    reference: input.reference,
    currency: input.currency ?? "IRR",
    memo: "payment received",
    lines: [
      { accountCode: ACC.cash, debit: input.amount, credit: 0 },
      { accountCode: ACC.buyerCredit, debit: 0, credit: input.amount },
    ],
  };
}

/**
 * Entry 2 — the sale is recognized: buyer credit clears, host payable and
 * platform revenue (and tax payable) are established.
 * Reference: `sale:<orderId>`.
 */
export function saleRecognizedEntry(input: {
  reference: string;
  split: SaleSplit;
  currency?: string;
}): JournalEntryInput {
  const { gross, commission, hostShare, tax } = input.split;
  const lines: JournalLine[] = [
    { accountCode: ACC.buyerCredit, debit: gross, credit: 0 },
    { accountCode: ACC.hostPayable, debit: 0, credit: hostShare },
    { accountCode: ACC.platformRevenue, debit: 0, credit: commission },
  ];
  if (tax > 0) lines.push({ accountCode: ACC.taxPayable, debit: 0, credit: tax });
  return {
    reference: input.reference,
    currency: input.currency ?? "IRR",
    memo: "sale recognized",
    lines,
  };
}

/**
 * Entry 3 — a refund is recognized: reverse the host share and commission
 * proportionally, and raise a refund payable to the buyer.
 * Reference: `refund:<refundId>`.
 *
 * `refundAmount` is the gross refunded to the buyer. The commission returned is
 * the same proportion of the original commission as the refund is of the gross,
 * rounded once; the host share returned is the remainder.
 */
export function refundRecognizedEntry(input: {
  reference: string;
  refundAmount: number;
  originalGross: number;
  originalCommission: number;
  currency?: string;
}): JournalEntryInput {
  const { refundAmount, originalGross, originalCommission } = input;
  if (refundAmount <= 0 || refundAmount > originalGross) {
    throw new Error("refundAmount must be within (0, originalGross]");
  }
  const commissionReturned = roundRial((originalCommission * refundAmount) / originalGross);
  const hostReturned = refundAmount - commissionReturned;
  return {
    reference: input.reference,
    currency: input.currency ?? "IRR",
    memo: "refund recognized",
    lines: [
      { accountCode: ACC.hostPayable, debit: hostReturned, credit: 0 },
      { accountCode: ACC.platformRevenue, debit: commissionReturned, credit: 0 },
      { accountCode: ACC.refundPayable, debit: 0, credit: refundAmount },
    ],
  };
}

/**
 * Entry 4 — the refund is paid out to the buyer (refund payable clears, cash
 * out). Reference: `refund_paid:<refundId>`.
 */
export function refundPaidEntry(input: {
  reference: string;
  amount: number;
  currency?: string;
}): JournalEntryInput {
  return {
    reference: input.reference,
    currency: input.currency ?? "IRR",
    memo: "refund paid",
    lines: [
      { accountCode: ACC.refundPayable, debit: input.amount, credit: 0 },
      { accountCode: ACC.cash, debit: 0, credit: input.amount },
    ],
  };
}

/**
 * Entry 5 — a settlement is paid to the host (host payable clears, cash out).
 * Reference: `settlement:<batchId>`.
 */
export function settlementPaidEntry(input: {
  reference: string;
  amount: number;
  currency?: string;
}): JournalEntryInput {
  return {
    reference: input.reference,
    currency: input.currency ?? "IRR",
    memo: "settlement paid",
    lines: [
      { accountCode: ACC.hostPayable, debit: input.amount, credit: 0 },
      { accountCode: ACC.cash, debit: 0, credit: input.amount },
    ],
  };
}
