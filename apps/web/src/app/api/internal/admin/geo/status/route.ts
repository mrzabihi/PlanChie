import { NextResponse } from "next/server";
import { readNeshanConfig } from "@planchie/core/geo";
import { getGeoCache } from "@planchie/core/geo";
import { getGeoGovernance } from "@planchie/core/geo";
import { getGeoRegistry } from "@/lib/geo/execute";
import { maskKey } from "@/lib/neshan/respond";
import {
  bridgeDisabledResponse,
  isInternalAdminAuthorized,
  isInternalAdminBridgeEnabled,
  unauthorizedResponse,
} from "@/lib/admin-bridge/auth";

/**
 * GET /api/internal/admin/geo/status — full location-intelligence snapshot for
 * the admin panel «نقشه و مکان» page. Service-token only. The service key is
 * masked; the map key is reported as present/absent only.
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!isInternalAdminBridgeEnabled()) return bridgeDisabledResponse();
  if (!isInternalAdminAuthorized(req)) return unauthorizedResponse();

  const config = readNeshanConfig();
  const registry = getGeoRegistry();
  const governance = getGeoGovernance().snapshot();
  const cache = getGeoCache().stats();

  return NextResponse.json(
    {
      ok: true,
      configured: config.configured,
      serviceKeyMasked: maskKey(config.serviceKey),
      mapKeyPresent: config.mapKey !== null,
      baseUrl: config.baseUrl,
      services: config.services,
      providers: registry.providers().map((p) => ({
        id: p.id,
        displayName: p.displayName,
        configured: p.configured,
        services: p.services,
        enabled: p.enabled,
      })),
      governance,
      cache: { size: cache.size },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
