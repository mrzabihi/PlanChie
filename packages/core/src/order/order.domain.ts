import type { OrderStatus } from "@planchie/db";
import { Order } from "./order.entity";

/**
 * Order lifecycle + refund decisions (CIMO phase 5) — pure, testable, no DB.
 * The state machine mirrors §4.3 of the phase-0 architecture: the only path to
 * money is server-verified payment, and refunds come only from a paid order.
 */

const TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  created: ["held", "cancelled", "failed"],
  held: ["awaiting_payment", "expired", "cancelled"],
  awaiting_payment: ["paid", "reconciliation_required", "expired", "cancelled"],
  reconciliation_required: ["paid", "cancelled"],
  paid: ["fulfilled", "refunded", "partially_refunded"],
  fulfilled: [],
  failed: [],
  expired: [],
  cancelled: [],
  refunded: [],
  partially_refunded: [],
};

/** Is `from → to` a legal state transition? (no self-loops) */
export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  if (from === to) return false;
  return TRANSITIONS[from].includes(to);
}

export type RefundDecision =
  | { ok: true; kind: "full" | "partial" }
  | { ok: false; reason: "not_paid" | "invalid_amount" | "over_refund" };

/** Whether (and how much of) a refund is allowed on a paid order. */
export function decideRefund(order: Order, refundAmount: number): RefundDecision {
  if (order.status !== "paid") return { ok: false, reason: "not_paid" };
  if (refundAmount <= 0) return { ok: false, reason: "invalid_amount" };
  if (refundAmount > order.amount) return { ok: false, reason: "over_refund" };
  return { ok: true, kind: refundAmount === order.amount ? "full" : "partial" };
}
