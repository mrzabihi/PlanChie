import { and, eq, inArray, isNull } from "drizzle-orm";
import { db, plan as planTable } from "@planchie/db";
import { Errors } from "@planchie/shared";
import { devGetPlan, devTransitionPlanStatus, isDevPlanMode } from "./dev-store";

/**
 * Cancel a Plan (R2 base). Host or admin; from published/full/in_progress.
 * R2 has no members yet (join is R4), so this is a state transition +
 * honest copy. Notifications to members arrive with R6.
 */

export interface CancelPlanContext {
  userId: string;
  role?: string; // 'user' | 'curator' | 'admin'
}

// D4: cancel is only for a live plan (post-publication). Pre-publication
// abandonment (draft/pending_review/needs_revision/approved/rejected) is a
// soft delete, not a cancellation — this keeps `cancelled` in the
// post-publication set of plan_published_at_chk (published_at never nulled).
const CANCELLABLE_STATUSES = ["published", "full", "in_progress"];

export async function cancelPlan(id: string, ctx: CancelPlanContext): Promise<{ id: string }> {
  const isAdmin = ctx.role === "admin";

  // ── Dev (no DB) path ────────────────────────────────────────────────
  if (isDevPlanMode()) {
    const p = devGetPlan(id);
    if (!p) throw Errors.notFound("پلن");
    if (p.hostId !== ctx.userId && !isAdmin) {
      throw Errors.forbidden();
    }
    const updated = devTransitionPlanStatus(id, CANCELLABLE_STATUSES, "cancelled");
    if (!updated) {
      throw Errors.conflict("این پلن در وضعیتی نیست که بتوان لغوش کرد.");
    }
    return { id };
  }

  // ── DB path ─────────────────────────────────────────────────────────
  const [current] = await db
    .select({ hostId: planTable.hostId, status: planTable.status })
    .from(planTable)
    .where(and(eq(planTable.id, id), isNull(planTable.deletedAt)))
    .limit(1);

  if (!current) throw Errors.notFound("پلن");
  if (current.hostId !== ctx.userId && !isAdmin) {
    throw Errors.forbidden();
  }

  const updatedRows = await db
    .update(planTable)
    .set({ status: "cancelled", updatedAt: new Date() })
    .where(
      and(
        eq(planTable.id, id),
        isNull(planTable.deletedAt),
        // state machine §1: only these may transition to cancelled
        inArray(planTable.status, CANCELLABLE_STATUSES),
      ),
    )
    .returning({ id: planTable.id });

  if (updatedRows.length === 0) {
    throw Errors.conflict("این پلن در وضعیتی نیست که بتوان لغوش کرد.");
  }
  return { id };
}
