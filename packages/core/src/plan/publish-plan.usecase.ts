import { and, eq, isNull, sql } from "drizzle-orm";
import { db, plan as planTable } from "@planchie/db";
import { Errors } from "@planchie/shared";
import { devGetPlan, devTransitionPlanStatus, isDevPlanMode } from "./dev-store";

/**
 * Publish a Plan (R2). RC9-safe: the transition is an atomic conditional UPDATE,
 * so two concurrent publish requests produce exactly one publication — the loser
 * sees "already published" (idempotent success), never a duplicate.
 *
 * D11: public plans go to pending_review (editorial gate); private plans
 * publish directly. Paid plans cannot publish until R5 — they stay draft.
 */

export interface PublishPlanContext {
  userId: string;
}

export type PublishResult =
  | { outcome: "published"; id: string; status: "published" }
  | { outcome: "pending_review"; id: string; status: "pending_review" }
  | { outcome: "already_published"; id: string; status: string };

/** D11: public plans need editorial review; private plans publish directly. */
function publishTarget(visibility: string): "published" | "pending_review" {
  return visibility === "public" ? "pending_review" : "published";
}

export async function publishPlan(
  id: string,
  ctx: PublishPlanContext,
): Promise<PublishResult> {
  // ── Dev (no DB) path ────────────────────────────────────────────────
  if (isDevPlanMode()) {
    const p = devGetPlan(id);
    if (!p) throw Errors.notFound("پلن پیدا نشد.");
    if (p.hostId !== ctx.userId) throw Errors.forbidden();
    if (p.priceModel === "paid") {
      throw Errors.validation({
        priceModel: "انتشار پلن پولی تا راه‌اندازی پرداخت (R5) فعال نیست؛ پلن به‌صورت پیش‌نویس می‌ماند.",
      });
    }
    if (p.status === "published" || p.status === "pending_review") {
      return { outcome: "already_published", id, status: p.status };
    }
    if (p.status !== "draft") {
      throw Errors.conflict("این پلن در وضعیتی نیست که بتوان منتشرش کرد.");
    }
    const target = publishTarget(p.visibility);
    const updated = devTransitionPlanStatus(id, ["draft"], target, {
      publishedAt: target === "published" ? new Date().toISOString() : null,
    });
    if (!updated) {
      // Lost the race (RC9): someone else transitioned it between our read and write.
      return { outcome: "already_published", id, status: devGetPlan(id)?.status ?? "draft" };
    }
    return target === "published"
      ? { outcome: "published", id, status: "published" }
      : { outcome: "pending_review", id, status: "pending_review" };
  }

  // ── DB path ─────────────────────────────────────────────────────────
  const [current] = await db
    .select({
      hostId: planTable.hostId,
      status: planTable.status,
      visibility: planTable.visibility,
      priceModel: planTable.priceModel,
    })
    .from(planTable)
    .where(and(eq(planTable.id, id), isNull(planTable.deletedAt)))
    .limit(1);

  if (!current) throw Errors.notFound("پلن");
  if (current.hostId !== ctx.userId) {
    throw Errors.forbidden();
  }
  if (current.priceModel === "paid") {
    throw Errors.validation({
      priceModel: "انتشار پلن پولی تا راه‌اندازی پرداخت (R5) فعال نیست؛ پلن به‌صورت پیش‌نویس می‌ماند.",
    });
  }
  if (current.status === "published" || current.status === "pending_review") {
    return { outcome: "already_published", id, status: current.status };
  }
  if (current.status !== "draft") {
    throw Errors.conflict("این پلن در وضعیتی نیست که بتوان منتشرش کرد.");
  }

  const target = publishTarget(current.visibility);

  // RC9: atomic conditional UPDATE — only one concurrent request wins.
  const updatedRows = await db
    .update(planTable)
    .set({
      status: target,
      ...(target === "published" ? { publishedAt: sql`now()` } : {}),
      updatedAt: sql`now()`,
    })
    .where(
      and(
        eq(planTable.id, id),
        eq(planTable.status, "draft"),
        isNull(planTable.deletedAt),
      ),
    )
    .returning({ id: planTable.id, status: planTable.status });

  if (updatedRows.length === 0) {
    // Lost the race — the plan is no longer a draft. Idempotent success.
    const [reread] = await db
      .select({ status: planTable.status })
      .from(planTable)
      .where(eq(planTable.id, id))
      .limit(1);
    return { outcome: "already_published", id, status: reread?.status ?? "draft" };
  }

  return target === "published"
    ? { outcome: "published", id, status: "published" }
    : { outcome: "pending_review", id, status: "pending_review" };
}
