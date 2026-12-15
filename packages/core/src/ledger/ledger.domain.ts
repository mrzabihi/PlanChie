/**
 * Double-entry ledger — pure domain (Phase 3).
 *
 * Every money movement is a journal entry whose debits equal its credits, per
 * currency. Entries are immutable: a correction is a NEW reversing entry, never
 * an edit. This module is framework/DB-independent so the invariants are
 * provable in unit tests before any storage is involved.
 *
 * Money unit: integer minor units (Rial for IRR). 1 Toman = 10 Rial. No floats,
 * no dual conversion — the stored unit is the only unit here.
 */

export type AccountType = "asset" | "liability" | "revenue" | "expense" | "equity";

/** A chart-of-accounts entry. Codes are stable and referenced by journal lines. */
export interface LedgerAccount {
  code: string;
  type: AccountType;
  currency: string;
}

/** One side of a journal entry. Exactly one of debit/credit is positive. */
export interface JournalLine {
  accountCode: string;
  debit: number;
  credit: number;
}

export interface JournalEntryInput {
  /** Unique business reference — the idempotency key for this entry. */
  reference: string;
  currency: string;
  lines: JournalLine[];
  memo?: string;
}

export type LedgerError =
  | { code: "empty_entry" }
  | { code: "unbalanced"; debit: number; credit: number }
  | { code: "invalid_amount"; accountCode: string }
  | { code: "both_sides"; accountCode: string }
  | { code: "currency_mismatch"; accountCode: string; expected: string; got: string }
  | { code: "unknown_account"; accountCode: string }
  | { code: "duplicate_reference"; reference: string };

export type ValidationResult = { ok: true } | { ok: false; error: LedgerError };

function isNonNegativeInteger(n: number): boolean {
  return Number.isInteger(n) && n >= 0;
}

/**
 * Validate a journal entry against the double-entry invariants:
 *  - at least one line;
 *  - every amount is a non-negative integer;
 *  - each line is exactly one-sided (debit XOR credit, the other is 0);
 *  - all lines share the entry currency;
 *  - total debits equal total credits.
 */
export function validateEntry(
  entry: JournalEntryInput,
  accounts: ReadonlyMap<string, LedgerAccount>,
): ValidationResult {
  if (entry.lines.length === 0) return { ok: false, error: { code: "empty_entry" } };

  let debit = 0;
  let credit = 0;
  for (const line of entry.lines) {
    if (!isNonNegativeInteger(line.debit) || !isNonNegativeInteger(line.credit)) {
      return { ok: false, error: { code: "invalid_amount", accountCode: line.accountCode } };
    }
    const hasDebit = line.debit > 0;
    const hasCredit = line.credit > 0;
    if (hasDebit && hasCredit) {
      return { ok: false, error: { code: "both_sides", accountCode: line.accountCode } };
    }
    if (!hasDebit && !hasCredit) {
      return { ok: false, error: { code: "invalid_amount", accountCode: line.accountCode } };
    }
    const account = accounts.get(line.accountCode);
    // Reject an unknown account code: a typo would otherwise post a balanced
    // entry that silently corrupts the balance report (the DB trigger only
    // checks debit=credit, not that the account exists).
    if (!account) {
      return { ok: false, error: { code: "unknown_account", accountCode: line.accountCode } };
    }
    if (account.currency !== entry.currency) {
      return {
        ok: false,
        error: {
          code: "currency_mismatch",
          accountCode: line.accountCode,
          expected: entry.currency,
          got: account.currency,
        },
      };
    }
    debit += line.debit;
    credit += line.credit;
  }

  if (debit !== credit) {
    return { ok: false, error: { code: "unbalanced", debit, credit } };
  }
  return { ok: true };
}

/** Sum of debits and credits for a set of lines (for balance assertions). */
export function totals(lines: readonly JournalLine[]): { debit: number; credit: number } {
  let debit = 0;
  let credit = 0;
  for (const l of lines) {
    debit += l.debit;
    credit += l.credit;
  }
  return { debit, credit };
}

/**
 * Build the reversing entry for an existing entry: swap debit/credit on every
 * line and give it a new reference. The reversal is itself balanced, so the
 * original + reversal net to zero on every account.
 */
export function reverseEntry(
  original: JournalEntryInput,
  reversalReference: string,
): JournalEntryInput {
  return {
    reference: reversalReference,
    currency: original.currency,
    memo: `reversal of ${original.reference}`,
    lines: original.lines.map((l) => ({
      accountCode: l.accountCode,
      debit: l.credit,
      credit: l.debit,
    })),
  };
}

/**
 * Net balance per account across a set of entries, signed by normal balance:
 * assets/expenses increase on debit; liabilities/revenue/equity increase on
 * credit. Returns a map of accountCode → signed balance.
 */
export function accountBalances(
  entries: readonly JournalEntryInput[],
  accounts: ReadonlyMap<string, LedgerAccount>,
): Map<string, number> {
  const balances = new Map<string, number>();
  for (const entry of entries) {
    for (const line of entry.lines) {
      const account = accounts.get(line.accountCode);
      const normalDebit = account ? account.type === "asset" || account.type === "expense" : true;
      const delta = normalDebit ? line.debit - line.credit : line.credit - line.debit;
      balances.set(line.accountCode, (balances.get(line.accountCode) ?? 0) + delta);
    }
  }
  return balances;
}
