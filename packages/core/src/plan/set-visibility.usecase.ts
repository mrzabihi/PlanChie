import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { db, plan as planTable } from "@planchie/db";
import { Errors } from "@planchie/shared";
import { devGetPlan, devUpdatePlan, isDevPlanMode } from "./dev-store";

/**
 * SR06 — make a live plan private (or confidential) immediately.
 *
 * A host (or admin) can flip a published plan's visibility without touching
 * its status or published_at: the plan keeps its history (it did go live
 * once — see plan_published_at_chk) but leaves every discovery/search surface
 * on the very next read, because those surfaces filter on visibility at read
 * time and never serve a cached or pre-built index.
 *
 * Only live plans (published / full / in_progress) may be flipped; drafts and
 * terminal states are rejected with a conflict.
 */

export type PlanVisibility = "public" | "private" | "confidential";

const LIVE_STATUSES = ["published", "full", "in_progress"] as const;

export interface SetVisibilityContext {
  userId: string;
  role?: string;
}

export async function setPlanVisibility(
  id: string,
  visibility: PlanVisibility,
  ctx: SetVisibilityContext,
): Promise<{ id: string; visibility: PlanVisibility }> {
  if (isDevPlanMode()) {
    const p = devGetPlan(id);
    if (!p) throw Errors.notFound("پلن");
    if (p.hostId !== ctx.userId && ctx.role !== "admin") throw Errors.forbidden();
    if (!(LIVE_STATUSES as readonly string[]).includes(p.status)) {
      throw Errors.conflict("فقط پلن زنده را می‌توان خصوصی کرد");
    }
    devUpdatePlan(id, { visibility });
    return { id, visibility };
  }

  const [current] = await db
    .select({ hostId: planTable.hostId, status: planTable.status })
    .from(planTable)
    .where(and(eq(planTable.id, id), isNull(planTable.deletedAt)))
    .limit(1);
  if (!current) throw Errors.notFound("پلن");
  if (current.hostId !== ctx.userId && ctx.role !== "admin") throw Errors.forbidden();
  if (!(LIVE_STATUSES as readonly string[]).includes(current.status)) {
    throw Errors.conflict("فقط پلن زنده را می‌توان خصوصی کرد");
  }

  const updatedRows = await db
    .update(planTable)
    .set({ visibility, updatedAt: sql`now()` })
    .where(
      and(
        eq(planTable.id, id),
        inArray(planTable.status, [...LIVE_STATUSES]),
        isNull(planTable.deletedAt),
      ),
    )
    .returning({ id: planTable.id });

  if (updatedRows.length === 0) {
    throw Errors.conflict("فقط پلن زنده را می‌توان خصوصی کرد");
  }
  return { id, visibility };
}
