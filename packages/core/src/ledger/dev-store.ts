import { randomUUID } from "node:crypto";
import { isDevNoDbMode } from "../dev-mode";
import type { JournalEntryInput, JournalLine } from "./ledger.domain";

/**
 * In-memory ledger store for the no-DB local dev mode. Mirrors the production
 * tables (ledger_entry + ledger_line) so the usecase contract is identical.
 * Append-only: there is no update/delete path here either.
 */

export interface DevLedgerEntry {
  id: string;
  reference: string;
  currency: string;
  memo: string | null;
  reversesEntryId: string | null;
  createdAt: number;
  lines: JournalLine[];
}

interface DevLedgerStore {
  entries: DevLedgerEntry[];
  byReference: Map<string, string>;
}

const globalForLedger = globalThis as unknown as { __planchieLedgerStore?: DevLedgerStore };

function store(): DevLedgerStore {
  if (!globalForLedger.__planchieLedgerStore) {
    globalForLedger.__planchieLedgerStore = { entries: [], byReference: new Map() };
  }
  return globalForLedger.__planchieLedgerStore;
}

export function isLedgerDevMode(): boolean {
  return isDevNoDbMode();
}

function newId(): string {
  return randomUUID();
}

export function devFindEntryByReference(reference: string): DevLedgerEntry | null {
  const id = store().byReference.get(reference);
  if (!id) return null;
  return store().entries.find((e) => e.id === id) ?? null;
}

export function devAppendEntry(
  entry: JournalEntryInput,
  reversesEntryId: string | null,
): DevLedgerEntry {
  const row: DevLedgerEntry = {
    id: newId(),
    reference: entry.reference,
    currency: entry.currency,
    memo: entry.memo ?? null,
    reversesEntryId,
    createdAt: Date.now(),
    lines: entry.lines.map((l) => ({ ...l })),
  };
  store().entries.push(row);
  store().byReference.set(row.reference, row.id);
  return row;
}

export function devListEntries(): DevLedgerEntry[] {
  return [...store().entries].sort((a, b) => b.createdAt - a.createdAt);
}

/** Test isolation: clear the in-memory ledger between cases. */
export function devResetLedger(): void {
  globalForLedger.__planchieLedgerStore = { entries: [], byReference: new Map() };
}
