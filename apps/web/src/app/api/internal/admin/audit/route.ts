import { listAdminActions } from "@planchie/core/admin-bridge";
import {
  bridgeDisabledResponse,
  isInternalAdminAuthorized,
  isInternalAdminBridgeEnabled,
  unauthorizedResponse,
} from "@/lib/admin-bridge/auth";

/**
 * GET /api/internal/admin/audit — the append-only admin action audit trail.
 *
 * Service-token only. Read-only: there is no write path here (actions are
 * recorded by the usecases that perform them). Supports optional filters by
 * entity type/id, admin, and action, plus a limit.
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!isInternalAdminBridgeEnabled()) return bridgeDisabledResponse();
  if (!isInternalAdminAuthorized(req)) return unauthorizedResponse();

  const url = new URL(req.url);
  const limitRaw = Number(url.searchParams.get("limit"));
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 500) : 200;

  const rows = await listAdminActions({
    entityType: url.searchParams.get("entityType") ?? undefined,
    entityId: url.searchParams.get("entityId") ?? undefined,
    adminId: url.searchParams.get("adminId") ?? undefined,
    action: url.searchParams.get("action") ?? undefined,
    limit,
  });

  return Response.json({ asOf: new Date().toISOString(), rows });
}
