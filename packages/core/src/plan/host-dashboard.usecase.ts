import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { db, plan as planTable, report as reportTable } from "@planchie/db";
import { parseArtChoice } from "../artwork/validate";
import { isDevPlanMode, devListPlansByHost } from "./dev-store";

/**
 * HOST-001..003 (R2 base): the host's own dashboard data.
 * Counts by status + the host's plans with publish state. Reports are only
 * visible to admin/curator (permission matrix §2.5) — hosts never see who
 * reported their plans.
 */

export interface HostDashboard {
  counts: {
    draft: number;
    pendingReview: number;
    published: number;
    cancelled: number;
    other: number;
  };
  plans: {
    id: string;
    title: string;
    status: string;
    visibility: string;
    priceModel: string;
    capacity: number | null;
    seatsTaken: number;
    startsAt: Date | null;
    publishedAt: Date | null;
    /** Sticker artwork choice (J1) — drives the card cover. */
    artChoice: { kind: string; id?: number | null } | null;
  }[];
}

export async function getHostDashboard(hostId: string): Promise<HostDashboard> {
  // ── Dev (no DB) path ────────────────────────────────────────────────
  if (isDevPlanMode()) {
    const plans = devListPlansByHost(hostId);
    const counts = { draft: 0, pendingReview: 0, published: 0, cancelled: 0, other: 0 };
    for (const p of plans) {
      if (p.status === "draft") counts.draft++;
      else if (p.status === "pending_review") counts.pendingReview++;
      else if (p.status === "published") counts.published++;
      else if (p.status === "cancelled") counts.cancelled++;
      else counts.other++;
    }
    return {
      counts,
      plans: plans.map((p) => ({
        id: p.id,
        title: p.title,
        status: p.status,
        visibility: p.visibility,
        priceModel: p.priceModel,
        capacity: p.capacity,
        seatsTaken: p.seatsTaken,
        startsAt: p.startsAt ? new Date(p.startsAt) : null,
        publishedAt: p.publishedAt ? new Date(p.publishedAt) : null,
        artChoice: p.artChoice
          ? {
              kind: p.artChoice.kind,
              id: p.artChoice.kind === "sticker" ? p.artChoice.id : null,
            }
          : null,
      })),
    };
  }

  const rows = await db
    .select({
      id: planTable.id,
      title: planTable.title,
      status: planTable.status,
      visibility: planTable.visibility,
      priceModel: planTable.priceModel,
      capacity: planTable.capacity,
      seatsTaken: planTable.seatsTaken,
      startsAt: planTable.startsAt,
      publishedAt: planTable.publishedAt,
      artChoice: planTable.artChoice,
    })
    .from(planTable)
    .where(and(eq(planTable.hostId, hostId), isNull(planTable.deletedAt)))
    .orderBy(desc(planTable.createdAt));

  const counts = { draft: 0, pendingReview: 0, published: 0, cancelled: 0, other: 0 };
  for (const p of rows) {
    if (p.status === "draft") counts.draft++;
    else if (p.status === "pending_review") counts.pendingReview++;
    else if (p.status === "published") counts.published++;
    else if (p.status === "cancelled") counts.cancelled++;
    else counts.other++;
  }

  return {
    counts,
    plans: rows.map((p) => {
      const art = parseArtChoice(p.artChoice);
      return {
        ...p,
        artChoice: art
          ? { kind: art.kind, id: art.kind === "sticker" ? art.id : null }
          : null,
      };
    }),
  };
}

/**
 * Curator/admin view: open reports (D11 review tooling arrives in R6;
 * R2 exposes only the count of open reports for the admin console).
 */
export async function countOpenReports(): Promise<number> {
  if (isDevPlanMode()) {
    // Dev store has no admin console; report count is not needed locally.
    return 0;
  }
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(reportTable)
    .where(eq(reportTable.status, "open"));
  return row?.n ?? 0;
}
