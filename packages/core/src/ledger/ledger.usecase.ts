import { db, ledgerEntry, ledgerLine } from "@planchie/db";
import { ACCOUNT_MAP } from "./accounts";
import {
  devAppendEntry,
  devFindEntryByReference,
  devListEntries,
  isLedgerDevMode,
  type DevLedgerEntry,
} from "./dev-store";
import {
  accountBalances,
  reverseEntry,
  validateEntry,
  type JournalEntryInput,
  type LedgerError,
} from "./ledger.domain";

/**
 * Ledger usecase (Phase 3) — the only write path to the journal.
 *
 * `postEntry` is idempotent on `reference`: posting the same reference twice
 * returns the existing entry instead of double-posting. It validates the
 * double-entry invariants before writing, and the DB (or dev store) is the
 * final backstop. There is no update/delete — corrections use `postReversal`.
 */

export type PostResult =
  | { ok: true; entryId: string; reference: string; duplicate: boolean }
  | { ok: false; error: LedgerError };

function errorMessage(error: LedgerError): string {
  switch (error.code) {
    case "empty_entry":
      return "سند بدون سطر است";
    case "unbalanced":
      return `سند نامتوازن است: بدهکار ${error.debit} و بستانکار ${error.credit}`;
    case "invalid_amount":
      return `مبلغ نامعتبر در حساب ${error.accountCode}`;
    case "both_sides":
      return `سطر ${error.accountCode} هم بدهکار و هم بستانکار است`;
    case "currency_mismatch":
      return `واحد پول سطر ${error.accountCode} با سند نمی‌خواند`;
    case "unknown_account":
      return `حساب ${error.accountCode} در دفتر کل تعریف نشده است`;
    case "duplicate_reference":
      return `مرجع ${error.reference} قبلاً ثبت شده است`;
  }
}

/**
 * Post one journal entry. Idempotent on `reference`. Returns the existing entry
 * (duplicate: true) if the reference was already posted.
 */
export async function postEntry(
  entry: JournalEntryInput,
  opts?: { reversesEntryId?: string | null },
): Promise<PostResult> {
  const validation = validateEntry(entry, ACCOUNT_MAP);
  if (!validation.ok) return { ok: false, error: validation.error };

  if (isLedgerDevMode()) {
    const existing = devFindEntryByReference(entry.reference);
    if (existing) {
      return { ok: true, entryId: existing.id, reference: entry.reference, duplicate: true };
    }
    const row = devAppendEntry(entry, opts?.reversesEntryId ?? null);
    return { ok: true, entryId: row.id, reference: entry.reference, duplicate: false };
  }

  // Production: insert header + lines in one transaction. The unique reference
  // index makes a concurrent duplicate fail; we then read back the winner.
  try {
    const entryId = await db.transaction(async (tx) => {
      const [header] = await tx
        .insert(ledgerEntry)
        .values({
          reference: entry.reference,
          currency: entry.currency,
          memo: entry.memo ?? null,
          reversesEntryId: opts?.reversesEntryId ?? null,
        })
        .returning({ id: ledgerEntry.id });
      const id = header!.id;
      await tx.insert(ledgerLine).values(
        entry.lines.map((l) => ({
          entryId: id,
          accountCode: l.accountCode,
          debit: l.debit,
          credit: l.credit,
        })),
      );
      return id;
    });
    return { ok: true, entryId, reference: entry.reference, duplicate: false };
  } catch (err) {
    // Unique violation on reference → idempotent duplicate.
    const code = (err as { code?: string }).code;
    if (code === "23505") {
      const existing = await findEntryIdByReference(entry.reference);
      if (existing) {
        return { ok: true, entryId: existing, reference: entry.reference, duplicate: true };
      }
    }
    throw err;
  }
}

async function findEntryIdByReference(reference: string): Promise<string | null> {
  const { eq } = await import("drizzle-orm");
  const [row] = await db
    .select({ id: ledgerEntry.id })
    .from(ledgerEntry)
    .where(eq(ledgerEntry.reference, reference))
    .limit(1);
  return row?.id ?? null;
}

/**
 * Post the reversing entry for an existing entry. The reversal gets a new
 * reference (`<original>:reversal`) and is itself balanced, so the pair nets to
 * zero. Idempotent on the reversal reference.
 */
export async function postReversal(
  original: JournalEntryInput,
  originalEntryId: string,
): Promise<PostResult> {
  const reversal = reverseEntry(original, `${original.reference}:reversal`);
  return postEntry(reversal, { reversesEntryId: originalEntryId });
}

export interface LedgerEntryView {
  id: string;
  reference: string;
  currency: string;
  memo: string | null;
  reversesEntryId: string | null;
  createdAt: string;
  lines: { accountCode: string; debit: number; credit: number }[];
}

function toView(row: DevLedgerEntry): LedgerEntryView {
  return {
    id: row.id,
    reference: row.reference,
    currency: row.currency,
    memo: row.memo,
    reversesEntryId: row.reversesEntryId,
    createdAt: new Date(row.createdAt).toISOString(),
    lines: row.lines.map((l) => ({ ...l })),
  };
}

/** Read the journal (newest first). Read-only. */
export async function listEntries(limit = 200): Promise<LedgerEntryView[]> {
  if (isLedgerDevMode()) {
    return devListEntries().slice(0, limit).map(toView);
  }
  const { desc, inArray } = await import("drizzle-orm");
  const headers = await db
    .select()
    .from(ledgerEntry)
    .orderBy(desc(ledgerEntry.createdAt))
    .limit(limit);
  if (headers.length === 0) return [];
  const ids = headers.map((h) => h.id);
  const lines = await db.select().from(ledgerLine).where(inArray(ledgerLine.entryId, ids));
  const byEntry = new Map<string, { accountCode: string; debit: number; credit: number }[]>();
  for (const l of lines) {
    const arr = byEntry.get(l.entryId) ?? [];
    arr.push({ accountCode: l.accountCode, debit: l.debit, credit: l.credit });
    byEntry.set(l.entryId, arr);
  }
  return headers.map((h) => ({
    id: h.id,
    reference: h.reference,
    currency: h.currency,
    memo: h.memo,
    reversesEntryId: h.reversesEntryId,
    createdAt: h.createdAt.toISOString(),
    lines: byEntry.get(h.id) ?? [],
  }));
}

/** Net balance per account across the whole journal (for reconciliation). */
export async function accountBalanceReport(): Promise<Map<string, number>> {
  const entries = await listEntries(10_000);
  return accountBalances(
    entries.map((e) => ({ reference: e.reference, currency: e.currency, lines: e.lines })),
    ACCOUNT_MAP,
  );
}

export { errorMessage as ledgerErrorMessage };
