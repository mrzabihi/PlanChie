import { and, desc, eq, isNull } from "drizzle-orm";
import { db, plan as planTable } from "@planchie/db";
import { devListPlansByHost, isDevPlanMode } from "./dev-store";

/**
 * List the current user's plans (host view). R1: all statuses, newest first.
 */

export interface MyPlanSummary {
  id: string;
  title: string;
  status: string;
  visibility: string;
  priceModel: string;
  createdAt: Date;
}

export async function listMyPlans(userId: string): Promise<MyPlanSummary[]> {
  // ── Dev (no DB) path ────────────────────────────────────────────────
  if (isDevPlanMode()) {
    return devListPlansByHost(userId).map((p) => ({
      id: p.id,
      title: p.title,
      status: p.status,
      visibility: p.visibility,
      priceModel: p.priceModel,
      createdAt: new Date(p.createdAt),
    }));
  }

  const rows = await db
    .select({
      id: planTable.id,
      title: planTable.title,
      status: planTable.status,
      visibility: planTable.visibility,
      priceModel: planTable.priceModel,
      createdAt: planTable.createdAt,
    })
    .from(planTable)
    .where(and(eq(planTable.hostId, userId), isNull(planTable.deletedAt)))
    .orderBy(desc(planTable.createdAt));

  return rows;
}
