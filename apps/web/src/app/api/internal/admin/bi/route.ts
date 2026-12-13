import { buildBiSnapshot, normalizeBiDays } from "@planchie/core/admin-bridge";
import {
  bridgeDisabledResponse,
  isInternalAdminAuthorized,
  isInternalAdminBridgeEnabled,
  unauthorizedResponse,
} from "@/lib/admin-bridge/auth";

/**
 * GET /api/internal/admin/bi?days=7|30|90 — time-series BI snapshot.
 *
 * Service-token only (never reachable from a browser session). Returns the real
 * aggregated series from the live stores; all-zero when dev mode is off.
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!isInternalAdminBridgeEnabled()) return bridgeDisabledResponse();
  if (!isInternalAdminAuthorized(req)) return unauthorizedResponse();

  const url = new URL(req.url);
  const days = normalizeBiDays(Number(url.searchParams.get("days") ?? "30"));
  const snapshot = buildBiSnapshot(days);
  return Response.json(snapshot);
}
