import { and, eq, isNull, sql } from "drizzle-orm";
import { db, plan as planTable } from "@planchie/db";
import { Errors } from "@planchie/shared";
import { devGetPlan, devTransitionPlanStatus, isDevPlanMode } from "./dev-store";

/**
 * Archive a live plan (#30). Host or admin; published → archived. The plan
 * leaves discovery/consumer surfaces but keeps its published_at (it did go
 * live once — see plan_published_at_chk). RC9-safe conditional UPDATE.
 */

export interface ArchivePlanContext {
  userId: string;
  role?: string;
}

export async function archivePlan(
  id: string,
  ctx: ArchivePlanContext,
): Promise<{ id: string; status: "archived" }> {
  if (isDevPlanMode()) {
    const p = devGetPlan(id);
    if (!p) throw Errors.notFound("پلن");
    if (p.hostId !== ctx.userId && ctx.role !== "admin") throw Errors.forbidden();
    const updated = devTransitionPlanStatus(id, ["published"], "archived");
    if (!updated) throw Errors.conflict("فقط پلن منتشرشده را می‌توان بایگانی کرد.");
    return { id, status: "archived" };
  }

  const [current] = await db
    .select({ hostId: planTable.hostId })
    .from(planTable)
    .where(and(eq(planTable.id, id), isNull(planTable.deletedAt)))
    .limit(1);
  if (!current) throw Errors.notFound("پلن");
  if (current.hostId !== ctx.userId && ctx.role !== "admin") throw Errors.forbidden();

  const updatedRows = await db
    .update(planTable)
    .set({ status: "archived", updatedAt: sql`now()` })
    .where(
      and(
        eq(planTable.id, id),
        eq(planTable.status, "published"),
        isNull(planTable.deletedAt),
      ),
    )
    .returning({ id: planTable.id });

  if (updatedRows.length === 0) {
    throw Errors.conflict("فقط پلن منتشرشده را می‌توان بایگانی کرد.");
  }
  return { id, status: "archived" };
}
