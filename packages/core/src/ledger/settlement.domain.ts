/**
 * Settlement eligibility — pure domain (Phase 3).
 *
 * A host's settleable amount is derived from CONFIRMED, eligible sale entries
 * after the plan has ended and the hold period has elapsed, minus refunds,
 * deductions, risk reserve, blocked amounts, and anything already settled. Each
 * deduction is counted once. A negative balance becomes a debt case rather than
 * a negative payout.
 *
 * This module is pure: it takes already-loaded facts and returns a decision, so
 * the arithmetic is provable in unit tests independent of storage.
 */

export interface SaleFact {
  /** Unique sale reference (for de-duplication). */
  reference: string;
  /** Host's share of this sale, integer Rial. */
  hostShare: number;
  /** When the sale was recognized. */
  recognizedAt: Date;
  /** When the underlying plan ended (null if not yet ended). */
  planEndedAt: Date | null;
  /** Whether the sale is confirmed (paid + fulfilled, not disputed). */
  confirmed: boolean;
}

export interface RefundFact {
  reference: string;
  /** Host share returned to the buyer, integer Rial. */
  hostShareReturned: number;
  /** The sale this refund applies to. */
  saleReference: string;
}

export interface SettlementInput {
  sales: readonly SaleFact[];
  refunds: readonly RefundFact[];
  /** Amount already paid out in prior settlements, integer Rial. */
  alreadySettled: number;
  /** Risk reserve held back, integer Rial. */
  riskReserve: number;
  /** Other deductions (fees, penalties), integer Rial. */
  deductions: number;
  /** Hold period after plan end before a sale becomes eligible. */
  holdPeriodMs: number;
  /** Evaluation time. */
  now: Date;
}

export type SettlementDecision =
  | {
      ok: true;
      /** Amount eligible to settle now, integer Rial (>= 0). */
      settleable: number;
      /** Gross host share from eligible confirmed sales. */
      eligibleGross: number;
      /** Refunds applied against eligible sales. */
      refundsApplied: number;
      /** Total deductions applied. */
      deductionsApplied: number;
      /** Number of eligible sales. */
      eligibleSaleCount: number;
    }
  | {
      ok: false;
      reason: "negative_balance";
      /** The debt amount (positive), integer Rial. */
      debt: number;
    };

/**
 * Compute the settleable amount. A sale is eligible when it is confirmed, its
 * plan has ended, and `now >= planEndedAt + holdPeriodMs`. Refunds reduce the
 * eligible gross (only refunds tied to eligible sales). Deductions and the risk
 * reserve are subtracted once. Prior settlements are subtracted once.
 */
export function computeSettlement(input: SettlementInput): SettlementDecision {
  const eligibleRefs = new Set<string>();
  let eligibleGross = 0;

  for (const sale of input.sales) {
    if (!sale.confirmed) continue;
    if (sale.planEndedAt === null) continue;
    const eligibleAt = sale.planEndedAt.getTime() + input.holdPeriodMs;
    if (input.now.getTime() < eligibleAt) continue;
    // Dedup by reference: a caller that re-loads facts (e.g. after a retry)
    // must not inflate the settleable amount by passing the same sale twice.
    if (eligibleRefs.has(sale.reference)) continue;
    eligibleRefs.add(sale.reference);
    eligibleGross += sale.hostShare;
  }

  // Refunds only reduce eligible sales; a refund on an ineligible sale is not
  // counted here (it will be handled when that sale becomes eligible). Dedup by
  // refund reference so a duplicated refund fact is applied once.
  const seenRefunds = new Set<string>();
  let refundsApplied = 0;
  for (const refund of input.refunds) {
    if (!eligibleRefs.has(refund.saleReference)) continue;
    if (seenRefunds.has(refund.reference)) continue;
    seenRefunds.add(refund.reference);
    refundsApplied += refund.hostShareReturned;
  }

  const deductionsApplied = input.riskReserve + input.deductions;
  const net = eligibleGross - refundsApplied - deductionsApplied - input.alreadySettled;

  if (net < 0) {
    return { ok: false, reason: "negative_balance", debt: -net };
  }

  return {
    ok: true,
    settleable: net,
    eligibleGross,
    refundsApplied,
    deductionsApplied,
    eligibleSaleCount: eligibleRefs.size,
  };
}
