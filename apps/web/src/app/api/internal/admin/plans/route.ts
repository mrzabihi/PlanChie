import { adminListPlans, isDevNoDbMode } from "@planchie/core/admin-bridge";
import {
  bridgeDisabledResponse,
  isInternalAdminAuthorized,
  isInternalAdminBridgeEnabled,
  unauthorizedResponse,
} from "@/lib/admin-bridge/auth";

/**
 * GET /api/internal/admin/plans — the plan directory for the admin panel.
 *
 * Service-token only. Returns every non-deleted plan with the fields an admin
 * needs to triage (status, visibility, price model, capacity, timing) plus the
 * provenance fields (source, sourceKey, demo) and the optimistic-concurrency
 * version (directive §4/§5/§6). Private plans are included here because this is
 * the privileged admin surface — the public discovery readmodel is a different,
 * narrower path.
 */
export const dynamic = "force-dynamic";

export interface AdminPlanRow {
  id: string;
  title: string;
  hostId: string;
  world: string | null;
  status: string;
  visibility: "public" | "private" | "confidential";
  priceModel: "free" | "paid";
  amount: number | null;
  capacity: number | null;
  seatsTaken: number;
  startsAt: string | null;
  createdAt: number;
  publishedAt: string | null;
  /** Provenance (directive §4/§5): «منشأ» column + filter. */
  source: string | null;
  sourceKey: string | null;
  demo: boolean;
  adminEditedAt: number | null;
  /** Optimistic-concurrency version (directive §6). */
  version: number;
}

export async function GET(req: Request) {
  if (!isInternalAdminBridgeEnabled()) return bridgeDisabledResponse();
  if (!isInternalAdminAuthorized(req)) return unauthorizedResponse();

  if (!isDevNoDbMode()) {
    return Response.json({ asOf: new Date().toISOString(), devMode: false, rows: [] });
  }

  const rows: AdminPlanRow[] = adminListPlans().map((p) => ({
    id: p.id,
    title: p.title,
    hostId: p.hostId,
    world: p.world,
    status: p.status,
    visibility: p.visibility,
    priceModel: p.priceModel,
    amount: p.amount,
    capacity: p.capacity,
    seatsTaken: p.seatsTaken,
    startsAt: p.startsAt,
    createdAt: p.createdAt,
    publishedAt: p.publishedAt,
    source: p.source,
    sourceKey: p.sourceKey,
    demo: p.demo,
    adminEditedAt: p.adminEditedAt,
    version: p.version,
  }));

  return Response.json({ asOf: new Date().toISOString(), devMode: true, rows });
}
