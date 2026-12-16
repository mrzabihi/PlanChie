import { NextResponse } from "next/server";
import {
  getGeoCache,
  getGeoGovernance,
  readNeshanConfig,
  setNeshanServiceOverride,
  type NeshanService,
} from "@planchie/core/geo";
import {
  bridgeDisabledResponse,
  isInternalAdminAuthorized,
  isInternalAdminBridgeEnabled,
  unauthorizedResponse,
} from "@/lib/admin-bridge/auth";

/**
 * POST /api/internal/admin/geo/config — apply admin map settings.
 * Body: { services?: Partial<Record<Service, boolean>>, clearCache?: boolean,
 *         resetUsage?: boolean }
 * Service-token only. Toggles genuinely gate the proxy; cache/usage are the
 * real in-process singletons.
 */
export const dynamic = "force-dynamic";

const SERVICES: NeshanService[] = ["search", "geocoding", "routing", "region"];

export async function POST(req: Request) {
  if (!isInternalAdminBridgeEnabled()) return bridgeDisabledResponse();
  if (!isInternalAdminAuthorized(req)) return unauthorizedResponse();

  let body: {
    services?: Partial<Record<NeshanService, boolean>>;
    clearCache?: boolean;
    resetUsage?: boolean;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { code: "INVALID_JSON", message_fa: "بدنهٔ درخواست معتبر نیست" },
      { status: 400 },
    );
  }

  let cacheCleared = 0;
  if (body?.clearCache === true) cacheCleared = getGeoCache().clear();
  if (body?.resetUsage === true) getGeoGovernance().resetUsage();

  const changes = body?.services;
  if (changes && typeof changes === "object") {
    for (const s of SERVICES) {
      if (typeof changes[s] === "boolean") setNeshanServiceOverride(s, changes[s] as boolean);
    }
  }

  return NextResponse.json({
    ok: true,
    services: readNeshanConfig().services,
    cacheCleared,
  });
}
