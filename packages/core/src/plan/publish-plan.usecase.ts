import { and, eq, isNull, sql } from "drizzle-orm";
import { db, plan as planTable } from "@planchie/db";
import { Errors } from "@planchie/shared";
import { devGetPlan, devTransitionPlanStatus, isDevPlanMode } from "./dev-store";

/**
 * Publish a Plan (R2 + #30). RC9-safe: the transition is an atomic conditional
 * UPDATE, so two concurrent publish requests produce exactly one publication —
 * the loser sees "already published" (idempotent success), never a duplicate.
 *
 * D11: public plans go to pending_review (editorial gate); private plans
 * publish directly. #30: an `approved` plan (already vetted by a curator)
 * publishes straight to `published` — the host (or an admin) does the final
 * go-live. Paid plans cannot publish until R5 — they stay draft.
 */

export interface PublishPlanContext {
  userId: string;
  /** R2: 'admin' may publish a plan they don't host (D1). */
  role?: string;
}

export type PublishResult =
  | { outcome: "published"; id: string; status: "published"; sourceArticleId: string | null }
  | { outcome: "pending_review"; id: string; status: "pending_review"; sourceArticleId: string | null }
  | { outcome: "already_published"; id: string; status: string; sourceArticleId: string | null };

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
    if (p.hostId !== ctx.userId && ctx.role !== "admin") throw Errors.forbidden();
    if (p.priceModel === "paid") {
      throw Errors.validation({
        priceModel: "انتشار پلن پولی تا راه‌اندازی پرداخت (R5) فعال نیست؛ پلن به‌صورت پیش‌نویس می‌ماند.",
      });
    }
    if (p.status === "published" || p.status === "pending_review") {
      return { outcome: "already_published", id, status: p.status, sourceArticleId: p.sourceArticleId };
    }
    let target: "published" | "pending_review";
    let from: string[];
    if (p.status === "draft") {
      target = publishTarget(p.visibility);
      from = ["draft"];
    } else if (p.status === "approved") {
      target = "published";
      from = ["approved"];
    } else {
      throw Errors.conflict("این پلن در وضعیتی نیست که بتوان منتشرش کرد.");
    }
    const updated = devTransitionPlanStatus(id, from, target, {
      publishedAt: target === "published" ? new Date().toISOString() : null,
      reviewNote: null,
    });
    if (!updated) {
      // Lost the race (RC9): someone else transitioned it between our read and write.
      return { outcome: "already_published", id, status: devGetPlan(id)?.status ?? "draft", sourceArticleId: p.sourceArticleId };
    }
    return target === "published"
      ? { outcome: "published", id, status: "published", sourceArticleId: p.sourceArticleId }
      : { outcome: "pending_review", id, status: "pending_review", sourceArticleId: p.sourceArticleId };
  }

  // ── DB path ─────────────────────────────────────────────────────────
  const [current] = await db
    .select({
      hostId: planTable.hostId,
      status: planTable.status,
      visibility: planTable.visibility,
      priceModel: planTable.priceModel,
      sourceArticleId: planTable.sourceArticleId,
    })
    .from(planTable)
    .where(and(eq(planTable.id, id), isNull(planTable.deletedAt)))
    .limit(1);

  if (!current) throw Errors.notFound("پلن");
  if (current.hostId !== ctx.userId && ctx.role !== "admin") {
    throw Errors.forbidden();
  }
  if (current.priceModel === "paid") {
    throw Errors.validation({
      priceModel: "انتشار پلن پولی تا راه‌اندازی پرداخت (R5) فعال نیست؛ پلن به‌صورت پیش‌نویس می‌ماند.",
    });
  }
  if (current.status === "published" || current.status === "pending_review") {
    return { outcome: "already_published", id, status: current.status, sourceArticleId: current.sourceArticleId ?? null };
  }

  let target: "published" | "pending_review";
  let fromStatus: string;
  if (current.status === "draft") {
    target = publishTarget(current.visibility);
    fromStatus = "draft";
  } else if (current.status === "approved") {
    target = "published";
    fromStatus = "approved";
  } else {
    throw Errors.conflict("این پلن در وضعیتی نیست که بتوان منتشرش کرد.");
  }

  // RC9: atomic conditional UPDATE — only one concurrent request wins.
  const updatedRows = await db
    .update(planTable)
    .set({
      status: target,
      ...(target === "published" ? { publishedAt: sql`now()` } : {}),
      reviewNote: null,
      updatedAt: sql`now()`,
    })
    .where(
      and(
        eq(planTable.id, id),
        eq(planTable.status, fromStatus),
        isNull(planTable.deletedAt),
      ),
    )
    .returning({ id: planTable.id, status: planTable.status });

  if (updatedRows.length === 0) {
    // Lost the race — the plan is no longer in the expected status. Idempotent success.
    const [reread] = await db
      .select({ status: planTable.status })
      .from(planTable)
      .where(eq(planTable.id, id))
      .limit(1);
    return { outcome: "already_published", id, status: reread?.status ?? "draft", sourceArticleId: current.sourceArticleId ?? null };
  }

  return target === "published"
    ? { outcome: "published", id, status: "published", sourceArticleId: current.sourceArticleId ?? null }
    : { outcome: "pending_review", id, status: "pending_review", sourceArticleId: current.sourceArticleId ?? null };
}
