import { buildOverviewSnapshot } from "@planchie/core/admin";
import {
  bridgeDisabledResponse,
  isInternalAdminAuthorized,
  isInternalAdminBridgeEnabled,
  unauthorizedResponse,
} from "@/lib/admin-bridge/auth";

/**
 * GET /api/internal/admin/overview — platform KPIs for the admin dashboard.
 *
 * Service-token only (never reachable from a browser session). Returns the
 * real aggregated snapshot from the live stores; all-zero when dev mode is off.
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!isInternalAdminBridgeEnabled()) return bridgeDisabledResponse();
  if (!isInternalAdminAuthorized(req)) return unauthorizedResponse();

  const snapshot = buildOverviewSnapshot();
  return Response.json(snapshot);
}
