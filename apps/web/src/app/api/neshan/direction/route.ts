import { NextResponse } from "next/server";
import { parseLatLng, parseWaypoints, type GeoMode } from "@planchie/core/geo";
import { getGeoRegistry } from "@/lib/geo/execute";
import { geoOutcomeResponse } from "@/lib/geo/respond";

/**
 * GET /api/neshan/direction?origin=lat,lng&destination=lat,lng&type=car|motorcycle
 *   &alternative=1|0&waypoints=lat,lng|lat,lng&avoidTrafficZone=1&avoidOddEvenZone=1
 * Backward-compatible alias for /api/geo/direction — live routing, never cached.
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = parseLatLng(url.searchParams.get("origin"));
  const destination = parseLatLng(url.searchParams.get("destination"));

  if (!origin || !destination) {
    return NextResponse.json(
      { ok: false, code: "INVALID_ARGUMENT", message_fa: "مبدأ و مقصد الزامی است." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const mode: GeoMode = url.searchParams.get("type") === "motorcycle" ? "motorcycle" : "car";
  const alternative = url.searchParams.get("alternative") !== "0";
  const waypoints = parseWaypoints(url.searchParams.get("waypoints"));
  const avoidTrafficZone = url.searchParams.get("avoidTrafficZone") === "1";
  const avoidOddEvenZone = url.searchParams.get("avoidOddEvenZone") === "1";

  const outcome = await getGeoRegistry().directions({
    origin,
    destination,
    mode,
    alternative,
    waypoints: waypoints.length > 0 ? waypoints : undefined,
    avoidTrafficZone,
    avoidOddEvenZone,
  });
  return geoOutcomeResponse(outcome, (data) => ({ routes: data.routes }));
}
