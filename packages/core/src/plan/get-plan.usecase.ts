import { and, eq, isNull } from "drizzle-orm";
import { db, plan as planTable } from "@planchie/db";
import { devGetPlan, isDevPlanMode } from "./dev-store";

/**
 * Fetch a single Plan by id (host view / detail page).
 *
 * Privacy (non-negotiable #7): a private plan must never be reachable by a bare
 * public link. The caller is responsible for the visibility check against the
 * session; this use-case only returns the row (or null) and never leaks a
 * deleted plan.
 */

export interface PlanDetail {
  id: string;
  hostId: string;
  title: string;
  description: string | null;
  world: string | null;
  deliveryMode: string;
  visibility: string;
  priceModel: string;
  joinPolicy: string;
  hostModel: string;
  status: string;
  capacity: number | null;
  seatsTaken: number;
  createdAt: Date;
}

export async function getPlan(id: string): Promise<PlanDetail | null> {
  // ── Dev (no DB) path ────────────────────────────────────────────────
  if (isDevPlanMode()) {
    const p = devGetPlan(id);
    if (!p) return null;
    return {
      id: p.id,
      hostId: p.hostId,
      title: p.title,
      description: p.description,
      world: p.world,
      deliveryMode: p.deliveryMode,
      visibility: p.visibility,
      priceModel: p.priceModel,
      joinPolicy: p.joinPolicy,
      hostModel: p.hostModel,
      status: p.status,
      capacity: p.capacity,
      seatsTaken: p.seatsTaken,
      createdAt: new Date(p.createdAt),
    };
  }

  const [row] = await db
    .select()
    .from(planTable)
    .where(and(eq(planTable.id, id), isNull(planTable.deletedAt)))
    .limit(1);

  if (!row) return null;
  return {
    id: row.id,
    hostId: row.hostId,
    title: row.title,
    description: row.description,
    world: row.world,
    deliveryMode: row.deliveryMode,
    visibility: row.visibility,
    priceModel: row.priceModel,
    joinPolicy: row.joinPolicy,
    hostModel: row.hostModel,
    status: row.status,
    capacity: row.capacity,
    seatsTaken: row.seatsTaken,
    createdAt: row.createdAt,
  };
}
