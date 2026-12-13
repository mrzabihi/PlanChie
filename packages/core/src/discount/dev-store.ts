/**
 * In-memory Discount store for LOCAL DEVELOPMENT (no DB).
 *
 * Mirrors the plan/ticket dev-stores: active only when `isDevNoDbMode()`.
 * Production uses the real `discount_code` / `discount_redemption` tables whose
 * unique indexes are the authoritative concurrency backstop. This store
 * reproduces the same invariants (unique code per plan, one redemption per
 * (code, order)) so the redemption race is testable locally.
 */
import { isDevNoDbMode } from "../dev-mode";
import type { DiscountCodeProps } from "./discount.domain";

export interface DevDiscountRedemption {
  id: string;
  codeId: string;
  orderId: string;
  userId: string;
  amount: number;
  createdAt: number;
}

interface DevDiscountStore {
  codes: Map<string, DiscountCodeProps>; // keyed by code id
  byPlanCode: Map<string, string>; // `${planId}::${code}` -> codeId
  redemptions: Map<string, DevDiscountRedemption>; // keyed by redemption id
  byCodeOrder: Map<string, string>; // `${codeId}::${orderId}` -> redemption id
}

const globalForDiscounts = globalThis as unknown as {
  __planchieDevDiscountStore?: DevDiscountStore;
};

function store(): DevDiscountStore {
  if (!globalForDiscounts.__planchieDevDiscountStore) {
    globalForDiscounts.__planchieDevDiscountStore = {
      codes: new Map(),
      byPlanCode: new Map(),
      redemptions: new Map(),
      byCodeOrder: new Map(),
    };
  }
  return globalForDiscounts.__planchieDevDiscountStore;
}

export function devDiscountsEnabled(): boolean {
  return isDevNoDbMode();
}

function planCodeKey(planId: string, code: string): string {
  return `${planId}::${code}`;
}

export function devGetDiscountCode(id: string): DiscountCodeProps | null {
  return store().codes.get(id) ?? null;
}

export function devGetDiscountCodeByPlanCode(
  planId: string,
  code: string,
): DiscountCodeProps | null {
  const id = store().byPlanCode.get(planCodeKey(planId, code));
  return id ? (store().codes.get(id) ?? null) : null;
}

export function devListDiscountCodesForPlan(planId: string): DiscountCodeProps[] {
  return [...store().codes.values()]
    .filter((c) => c.planId === planId)
    .sort((a, b) => a.code.localeCompare(b.code));
}

/** Insert a code. Returns null if the (plan, code) pair already exists. */
export function devInsertDiscountCode(code: DiscountCodeProps): DiscountCodeProps | null {
  const s = store();
  const key = planCodeKey(code.planId, code.code);
  if (s.byPlanCode.has(key)) return null;
  s.codes.set(code.id, code);
  s.byPlanCode.set(key, code.id);
  return code;
}

export function devUpdateDiscountCode(
  id: string,
  patch: Partial<DiscountCodeProps>,
): DiscountCodeProps | null {
  const s = store();
  const existing = s.codes.get(id);
  if (!existing) return null;
  const next = { ...existing, ...patch };
  s.codes.set(id, next);
  return next;
}

export function devCountUserRedemptions(codeId: string, userId: string): number {
  let n = 0;
  for (const r of store().redemptions.values()) {
    if (r.codeId === codeId && r.userId === userId) n += 1;
  }
  return n;
}

export function devGetRedemptionByCodeOrder(
  codeId: string,
  orderId: string,
): DevDiscountRedemption | null {
  const id = store().byCodeOrder.get(`${codeId}::${orderId}`);
  return id ? (store().redemptions.get(id) ?? null) : null;
}

/**
 * Atomically record a redemption: insert the redemption row AND increment the
 * code's usedCount. Returns null if this (code, order) was already redeemed —
 * reproducing the DB unique index so a double-redeem cannot double-count.
 */
export function devInsertRedemption(r: DevDiscountRedemption): DevDiscountRedemption | null {
  const s = store();
  const key = `${r.codeId}::${r.orderId}`;
  if (s.byCodeOrder.has(key)) return null;
  s.redemptions.set(r.id, r);
  s.byCodeOrder.set(key, r.id);
  const code = s.codes.get(r.codeId);
  if (code) {
    s.codes.set(r.codeId, { ...code, usedCount: code.usedCount + 1 });
  }
  return r;
}

/** Test helper: wipe the store between cases. */
export function devResetDiscounts(): void {
  const s = store();
  s.codes.clear();
  s.byPlanCode.clear();
  s.redemptions.clear();
  s.byCodeOrder.clear();
}
