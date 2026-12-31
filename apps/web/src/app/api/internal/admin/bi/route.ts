import { buildBiSnapshot, normalizeBiDays } from "@planchie/core/admin-bridge";
import { devDiscoveryEventSummary } from "@planchie/core";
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
  // D04/D07 — discovery analytics summary (aggregated counts only, never raw
  // payloads or ids) rides along with the BI snapshot for the admin panel.
  return Response.json({ ...snapshot, discoveryEvents: devDiscoveryEventSummary() });
}
