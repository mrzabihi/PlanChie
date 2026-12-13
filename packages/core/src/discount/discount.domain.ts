/**
 * Discount code domain logic (owner directive 2026-12-13) — pure, testable, no DB.
 *
 * A discount code reduces an order's payable amount. It never reserves capacity
 * and never issues a ticket on its own. All money math is in integer minor units
 * (IRR) to avoid floating-point drift.
 *
 * The rules encoded here are the single source of truth for both the server
 * (authoritative) and the client (preview). The server re-runs `evaluateDiscount`
 * inside the redemption transaction; the client only previews.
 */

export type DiscountKind = "percent" | "amount";

export interface DiscountCodeProps {
  id: string;
  planId: string;
  /** Canonical, upper-cased code. */
  code: string;
  kind: DiscountKind;
  /** percent: 1..100 ; amount: minor units > 0 */
  value: number;
  /** Optional absolute cap for percent codes (minor units). */
  maxDiscount: number | null;
  /** Minimum order amount for the code to apply (minor units). */
  minOrder: number;
  /** Total redemptions allowed (null = unlimited). */
  usageLimit: number | null;
  /** Redemptions allowed per user (null = unlimited). */
  perUserLimit: number | null;
  usedCount: number;
  status: "active" | "disabled";
  startsAt: Date | null;
  expiresAt: Date | null;
}

/** Canonicalize a user-typed code: trim, upper-case. */
export function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase();
}

/** Is the code's character set / length valid? (1..6 of A-Z 0-9 . _) */
export function isValidCodeFormat(raw: string): boolean {
  return /^[A-Z0-9._]{1,6}$/.test(normalizeCode(raw));
}

export type DiscountRejection =
  | "not_found"
  | "disabled"
  | "not_started"
  | "expired"
  | "usage_limit_reached"
  | "per_user_limit_reached"
  | "below_min_order"
  | "wrong_plan";

export type DiscountEvaluation =
  | { ok: true; discountAmount: number; payableAmount: number }
  | { ok: false; reason: DiscountRejection };

export interface EvaluateInput {
  code: DiscountCodeProps;
  /** The order's pre-discount amount (minor units). */
  orderAmount: number;
  /** The plan the order belongs to. */
  planId: string;
  /** How many times this user already redeemed this code. */
  userRedemptions: number;
  now: Date;
}

/**
 * Compute the absolute discount for a code against an order amount, clamped so
 * it never exceeds the order (payable never goes negative).
 */
export function computeDiscountAmount(
  code: Pick<DiscountCodeProps, "kind" | "value" | "maxDiscount">,
  orderAmount: number,
): number {
  if (orderAmount <= 0) return 0;
  let raw: number;
  if (code.kind === "percent") {
    // Integer math: floor(amount * pct / 100). Never rounds up.
    raw = Math.floor((orderAmount * code.value) / 100);
    if (code.maxDiscount !== null && raw > code.maxDiscount) {
      raw = code.maxDiscount;
    }
  } else {
    raw = code.value;
  }
  if (raw < 0) raw = 0;
  return Math.min(raw, orderAmount);
}

/**
 * Full server-side evaluation: is this code usable for this order right now,
 * and if so how much does it take off? Order of checks matters — the first
 * failing condition is the reason returned.
 */
export function evaluateDiscount(input: EvaluateInput): DiscountEvaluation {
  const { code, orderAmount, planId, userRedemptions, now } = input;

  if (code.planId !== planId) return { ok: false, reason: "wrong_plan" };
  if (code.status !== "active") return { ok: false, reason: "disabled" };
  if (code.startsAt !== null && now < code.startsAt) {
    return { ok: false, reason: "not_started" };
  }
  if (code.expiresAt !== null && now >= code.expiresAt) {
    return { ok: false, reason: "expired" };
  }
  if (code.usageLimit !== null && code.usedCount >= code.usageLimit) {
    return { ok: false, reason: "usage_limit_reached" };
  }
  if (code.perUserLimit !== null && userRedemptions >= code.perUserLimit) {
    return { ok: false, reason: "per_user_limit_reached" };
  }
  if (orderAmount < code.minOrder) {
    return { ok: false, reason: "below_min_order" };
  }

  const discountAmount = computeDiscountAmount(code, orderAmount);
  return {
    ok: true,
    discountAmount,
    payableAmount: orderAmount - discountAmount,
  };
}

/** Persian, user-facing reason for a rejection (no Latin punctuation). */
export function discountRejectionMessage(reason: DiscountRejection): string {
  switch (reason) {
    case "not_found":
      return "این کد تخفیف پیدا نشد";
    case "disabled":
      return "این کد تخفیف غیرفعال است";
    case "not_started":
      return "این کد تخفیف هنوز فعال نشده است";
    case "expired":
      return "این کد تخفیف منقضی شده است";
    case "usage_limit_reached":
      return "ظرفیت استفاده از این کد تخفیف تکمیل شده است";
    case "per_user_limit_reached":
      return "تو قبلاً از این کد تخفیف استفاده کرده‌ای";
    case "below_min_order":
      return "مبلغ سفارش برای این کد تخفیف کافی نیست";
    case "wrong_plan":
      return "این کد تخفیف برای این پلن نیست";
  }
}
