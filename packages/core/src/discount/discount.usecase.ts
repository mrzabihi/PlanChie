import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import {
  db,
  discountCode as discountCodeTable,
  discountRedemption as discountRedemptionTable,
  plan as planTable,
} from "@planchie/db";
import { Errors } from "@planchie/shared";
import { isDevNoDbMode } from "../dev-mode";
import { devGetPlan } from "../plan/dev-store";
import {
  computeDiscountAmount,
  discountRejectionMessage,
  evaluateDiscount,
  isValidCodeFormat,
  normalizeCode,
  type DiscountCodeProps,
} from "./discount.domain";
import {
  devCountUserRedemptions,
  devGetDiscountCode,
  devGetDiscountCodeByPlanCode,
  devGetRedemptionByCodeOrder,
  devInsertDiscountCode,
  devInsertRedemption,
  devListDiscountCodesForPlan,
  devUpdateDiscountCode,
} from "./dev-store";

/**
 * Discount code usecases (owner directive 2026-12-13).
 *
 * Create / list / disable a code (host-scoped), and redeem a code against an
 * order (server-authoritative). The redemption path is the security-critical
 * one: it re-evaluates every rule server-side and records the redemption
 * atomically. Payment itself stays R5-gated — a redemption only reduces the
 * order's payable amount; it never charges or issues a ticket.
 */

function devId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

/**
 * IDOR guard: a discount code belongs to a plan, and only that plan's host (or
 * an admin) may create, list or disable it. A foreign plan id resolves to 404
 * so the caller cannot probe for existence.
 */
async function assertPlanHost(
  ctx: DiscountContext,
  planId: string,
): Promise<void> {
  const isAdmin = ctx.role === "admin";

  if (isDevNoDbMode()) {
    const plan = devGetPlan(planId);
    if (!plan || plan.deletedAt !== null) throw Errors.notFound("پلن");
    if (plan.hostId !== ctx.userId && !isAdmin) throw Errors.forbidden();
    return;
  }

  const [row] = await db
    .select({ hostId: planTable.hostId })
    .from(planTable)
    .where(and(eq(planTable.id, planId), isNull(planTable.deletedAt)))
    .limit(1);
  if (!row) throw Errors.notFound("پلن");
  if (row.hostId !== ctx.userId && !isAdmin) throw Errors.forbidden();
}

// ── Create ────────────────────────────────────────────────────────────────

export const createDiscountInput = z
  .object({
    planId: z.string().trim().min(1),
    code: z.string().trim().min(1).max(6),
    kind: z.enum(["percent", "amount"]),
    value: z.number().int().positive(),
    maxDiscount: z.number().int().positive().nullable().optional(),
    minOrder: z.number().int().nonnegative().default(0),
    usageLimit: z.number().int().positive().nullable().optional(),
    perUserLimit: z.number().int().positive().nullable().optional(),
    startsAt: z.string().datetime({ offset: true }).nullable().optional(),
    expiresAt: z.string().datetime({ offset: true }).nullable().optional(),
  })
  .refine((v) => isValidCodeFormat(v.code), {
    message: "کد تخفیف باید حداکثر ۶ نویسه و شامل حروف، رقم، نقطه یا زیرخط باشد",
    path: ["code"],
  })
  .refine((v) => v.kind !== "percent" || (v.value >= 1 && v.value <= 100), {
    message: "درصد تخفیف باید بین ۱ تا ۱۰۰ باشد",
    path: ["value"],
  })
  .refine(
    (v) =>
      !v.startsAt || !v.expiresAt || new Date(v.startsAt) < new Date(v.expiresAt),
    { message: "زمان پایان باید بعد از زمان شروع باشد", path: ["expiresAt"] },
  );

export type CreateDiscountInput = z.input<typeof createDiscountInput>;

export interface DiscountContext {
  userId: string;
  /** 'user' | 'curator' | 'admin' — an admin may manage any plan's codes. */
  role?: string;
}

export async function createDiscountCode(
  ctx: DiscountContext,
  raw: CreateDiscountInput,
): Promise<{ id: string; code: string }> {
  // safeParse (not parse): a raw ZodError would surface as a 500. The schema's
  // refinements carry specific Persian messages, so surface the first one as a
  // 422 instead.
  const parsed = createDiscountInput.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw Errors.invalid(first?.message ?? "اطلاعات کد تخفیف نامعتبر است");
  }
  const input = parsed.data;
  const code = normalizeCode(input.code);

  await assertPlanHost(ctx, input.planId);

  const props: DiscountCodeProps = {
    id: devId("disc"),
    planId: input.planId,
    code,
    kind: input.kind,
    value: input.value,
    maxDiscount: input.maxDiscount ?? null,
    minOrder: input.minOrder,
    usageLimit: input.usageLimit ?? null,
    perUserLimit: input.perUserLimit ?? null,
    usedCount: 0,
    status: "active",
    startsAt: input.startsAt ? new Date(input.startsAt) : null,
    expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
  };

  if (isDevNoDbMode()) {
    const created = devInsertDiscountCode(props);
    if (!created) {
      throw Errors.invalid("این کد تخفیف قبلاً برای این پلن ثبت شده است");
    }
    return { id: created.id, code: created.code };
  }

  // DB path: unique (plan_id, code) is the backstop; map a conflict to a 422.
  try {
    const [row] = await db
      .insert(discountCodeTable)
      .values({
        planId: props.planId,
        code: props.code,
        kind: props.kind,
        value: props.value,
        maxDiscount: props.maxDiscount,
        minOrder: props.minOrder,
        usageLimit: props.usageLimit,
        perUserLimit: props.perUserLimit,
        startsAt: props.startsAt,
        expiresAt: props.expiresAt,
      })
      .returning({ id: discountCodeTable.id, code: discountCodeTable.code });
    if (!row) throw Errors.internal();
    return { id: row.id, code: row.code };
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw Errors.invalid("این کد تخفیف قبلاً برای این پلن ثبت شده است");
    }
    throw err;
  }
}

// ── List (host-scoped) ──────────────────────────────────────────────────────

export async function listDiscountCodesForPlan(
  ctx: DiscountContext,
  planId: string,
): Promise<DiscountCodeProps[]> {
  await assertPlanHost(ctx, planId);
  if (isDevNoDbMode()) {
    return devListDiscountCodesForPlan(planId);
  }
  const rows = await db
    .select()
    .from(discountCodeTable)
    .where(eq(discountCodeTable.planId, planId));
  return rows.map(rowToProps);
}

// ── Disable ─────────────────────────────────────────────────────────────────

export async function disableDiscountCode(
  ctx: DiscountContext,
  codeId: string,
): Promise<void> {
  if (isDevNoDbMode()) {
    const existing = devGetDiscountCode(codeId);
    if (!existing) throw Errors.notFound("کد تخفیف");
    await assertPlanHost(ctx, existing.planId);
    const updated = devUpdateDiscountCode(codeId, { status: "disabled" });
    if (!updated) throw Errors.notFound("کد تخفیف");
    return;
  }

  // Resolve the owning plan first so a foreign code id is a 404/403, never a
  // blind update (IDOR).
  const [existing] = await db
    .select({ planId: discountCodeTable.planId })
    .from(discountCodeTable)
    .where(eq(discountCodeTable.id, codeId))
    .limit(1);
  if (!existing) throw Errors.notFound("کد تخفیف");
  await assertPlanHost(ctx, existing.planId);

  const [row] = await db
    .update(discountCodeTable)
    .set({ status: "disabled" })
    .where(eq(discountCodeTable.id, codeId))
    .returning({ id: discountCodeTable.id });
  if (!row) throw Errors.notFound("کد تخفیف");
}

// ── Redeem (server-authoritative) ───────────────────────────────────────────

export interface RedeemInput {
  planId: string;
  orderId: string;
  rawCode: string;
  orderAmount: number;
}

export interface RedeemResult {
  discountAmount: number;
  payableAmount: number;
  code: string;
}

/**
 * Validate a code against an order and record the redemption. Throws a 422 with
 * a specific Persian reason when the code is unusable. Idempotent per
 * (code, order): a second redeem of the same code on the same order returns the
 * same result without double-counting.
 */
export async function redeemDiscountCode(
  ctx: DiscountContext,
  input: RedeemInput,
): Promise<RedeemResult> {
  const code = normalizeCode(input.rawCode);
  if (!isValidCodeFormat(code)) {
    throw Errors.invalid(discountRejectionMessage("not_found"));
  }

  if (isDevNoDbMode()) {
    const found = devGetDiscountCodeByPlanCode(input.planId, code);
    if (!found) throw Errors.invalid(discountRejectionMessage("not_found"));

    // Idempotency FIRST: a retry of the same (code, order) must return the same
    // result even if the code's usage limit has since been consumed. Checking
    // limits before this would turn a safe retry into a spurious rejection.
    const existing = devGetRedemptionByCodeOrder(found.id, input.orderId);
    if (existing) {
      return {
        discountAmount: existing.amount,
        payableAmount: Math.max(0, input.orderAmount - existing.amount),
        code: found.code,
      };
    }

    const userRedemptions = devCountUserRedemptions(found.id, ctx.userId);
    const evaluation = evaluateDiscount({
      code: found,
      orderAmount: input.orderAmount,
      planId: input.planId,
      userRedemptions,
      now: new Date(),
    });
    if (!evaluation.ok) {
      throw Errors.invalid(discountRejectionMessage(evaluation.reason));
    }

    // Record atomically; a duplicate (code, order) is a no-op that still
    // returns the same computed amounts (idempotent).
    devInsertRedemption({
      id: devId("red"),
      codeId: found.id,
      orderId: input.orderId,
      userId: ctx.userId,
      amount: evaluation.discountAmount,
      createdAt: Date.now(),
    });

    return {
      discountAmount: evaluation.discountAmount,
      payableAmount: evaluation.payableAmount,
      code: found.code,
    };
  }

  // DB path: evaluate then insert redemption + increment usedCount in one tx.
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(discountCodeTable)
      .where(
        and(
          eq(discountCodeTable.planId, input.planId),
          eq(discountCodeTable.code, code),
        ),
      )
      .for("update");
    if (!row) throw Errors.invalid(discountRejectionMessage("not_found"));

    const props = rowToProps(row);

    // Idempotency FIRST (same reasoning as the dev path): a retry of the same
    // (code, order) returns the recorded amount even if the limit is now full.
    const [prior] = await tx
      .select({ amount: discountRedemptionTable.amount })
      .from(discountRedemptionTable)
      .where(
        and(
          eq(discountRedemptionTable.codeId, props.id),
          eq(discountRedemptionTable.orderId, input.orderId),
        ),
      )
      .limit(1);
    if (prior) {
      return {
        discountAmount: prior.amount,
        payableAmount: Math.max(0, input.orderAmount - prior.amount),
        code: props.code,
      };
    }

    const userRedemptions = await countUserRedemptionsDb(tx, props.id, ctx.userId);
    const evaluation = evaluateDiscount({
      code: props,
      orderAmount: input.orderAmount,
      planId: input.planId,
      userRedemptions,
      now: new Date(),
    });
    if (!evaluation.ok) {
      throw Errors.invalid(discountRejectionMessage(evaluation.reason));
    }

    try {
      await tx.insert(discountRedemptionTable).values({
        codeId: props.id,
        orderId: input.orderId,
        userId: ctx.userId,
        amount: evaluation.discountAmount,
      });
    } catch (err) {
      // Already redeemed on this order → idempotent success.
      if (isUniqueViolation(err)) {
        return {
          discountAmount: evaluation.discountAmount,
          payableAmount: evaluation.payableAmount,
          code: props.code,
        };
      }
      throw err;
    }

    await tx
      .update(discountCodeTable)
      .set({ usedCount: props.usedCount + 1 })
      .where(eq(discountCodeTable.id, props.id));

    return {
      discountAmount: evaluation.discountAmount,
      payableAmount: evaluation.payableAmount,
      code: props.code,
    };
  });
}

// ── helpers ─────────────────────────────────────────────────────────────────

function rowToProps(row: typeof discountCodeTable.$inferSelect): DiscountCodeProps {
  return {
    id: row.id,
    planId: row.planId,
    code: row.code,
    kind: row.kind as DiscountCodeProps["kind"],
    value: row.value,
    maxDiscount: row.maxDiscount,
    minOrder: row.minOrder,
    usageLimit: row.usageLimit,
    perUserLimit: row.perUserLimit,
    usedCount: row.usedCount,
    status: row.status as DiscountCodeProps["status"],
    startsAt: row.startsAt,
    expiresAt: row.expiresAt,
  };
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23505"
  );
}

async function countUserRedemptionsDb(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  codeId: string,
  userId: string,
): Promise<number> {
  const rows = await tx
    .select({ id: discountRedemptionTable.id })
    .from(discountRedemptionTable)
    .where(
      and(
        eq(discountRedemptionTable.codeId, codeId),
        eq(discountRedemptionTable.userId, userId),
      ),
    );
  return rows.length;
}

// Re-export the pure helper so callers can preview without a DB round-trip.
export { computeDiscountAmount };
