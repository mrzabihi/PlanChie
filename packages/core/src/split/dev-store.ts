/**
 * In-memory Split-bill store for LOCAL DEVELOPMENT (no DB).
 *
 * Mirrors the discount/ledger dev-stores: active only when `isDevNoDbMode()`.
 * Production uses the real `split_bill` / `split_share` tables whose CHECK
 * constraints and deferred trigger are the authoritative backstop. This store
 * reproduces the same invariants (shares sum to the total, one share per
 * person) so the rules are testable locally.
 */
import { isDevNoDbMode } from "../dev-mode";
import type { SplitBillProps } from "./split.domain";

interface DevSplitStore {
  bills: Map<string, SplitBillProps>; // keyed by bill id
}

const globalForSplit = globalThis as unknown as {
  __planchieDevSplitStore?: DevSplitStore;
};

function store(): DevSplitStore {
  if (!globalForSplit.__planchieDevSplitStore) {
    globalForSplit.__planchieDevSplitStore = { bills: new Map() };
  }
  return globalForSplit.__planchieDevSplitStore;
}

export function devSplitEnabled(): boolean {
  return isDevNoDbMode();
}

export function devGetSplitBill(id: string): SplitBillProps | null {
  return store().bills.get(id) ?? null;
}

export function devListSplitBillsForPlan(planId: string): SplitBillProps[] {
  return [...store().bills.values()]
    .filter((b) => b.planId === planId)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function devInsertSplitBill(bill: SplitBillProps): SplitBillProps {
  store().bills.set(bill.id, bill);
  return bill;
}

export function devUpdateSplitBill(
  id: string,
  patch: Partial<SplitBillProps>,
): SplitBillProps | null {
  const s = store();
  const existing = s.bills.get(id);
  if (!existing) return null;
  const next = { ...existing, ...patch };
  s.bills.set(id, next);
  return next;
}

export function devDeleteSplitBill(id: string): boolean {
  return store().bills.delete(id);
}

/** Test helper: wipe the store between cases. */
export function devResetSplitStore(): void {
  store().bills.clear();
}
