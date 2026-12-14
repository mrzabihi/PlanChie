import type { LedgerAccount } from "./ledger.domain";

/**
 * Chart of accounts (Phase 3). Stable codes referenced by every journal entry.
 *
 * The marketplace money flow, in plain terms:
 *   - A buyer pays → cash (asset) up, buyer-credit (liability) up.
 *   - The sale is recognized → buyer-credit down, host-payable (liability) up,
 *     platform-revenue (revenue) up, tax-payable (liability) up.
 *   - A refund → reverses the recognized sale proportionally.
 *   - A settlement → host-payable down, cash out (asset) down.
 *
 * All accounts are IRR (Rial) for the pilot. A second currency would add its own
 * account set; the ledger never mixes currencies within an entry.
 */

export const ACCOUNTS: readonly LedgerAccount[] = [
  // Assets
  { code: "cash", type: "asset", currency: "IRR" },
  { code: "cash_in_transit", type: "asset", currency: "IRR" },
  // Liabilities
  { code: "buyer_credit", type: "liability", currency: "IRR" },
  { code: "host_payable", type: "liability", currency: "IRR" },
  { code: "tax_payable", type: "liability", currency: "IRR" },
  { code: "refund_payable", type: "liability", currency: "IRR" },
  // Revenue
  { code: "platform_revenue", type: "revenue", currency: "IRR" },
  // Expense
  { code: "payment_fee_expense", type: "expense", currency: "IRR" },
  // Equity
  { code: "opening_equity", type: "equity", currency: "IRR" },
];

export const ACCOUNT_MAP: ReadonlyMap<string, LedgerAccount> = new Map(
  ACCOUNTS.map((a) => [a.code, a]),
);

/** Account codes as a typed constant for call sites. */
export const ACC = {
  cash: "cash",
  cashInTransit: "cash_in_transit",
  buyerCredit: "buyer_credit",
  hostPayable: "host_payable",
  taxPayable: "tax_payable",
  refundPayable: "refund_payable",
  platformRevenue: "platform_revenue",
  paymentFeeExpense: "payment_fee_expense",
  openingEquity: "opening_equity",
} as const;
