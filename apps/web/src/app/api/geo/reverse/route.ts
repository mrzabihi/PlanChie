import { NextResponse } from "next/server";
import { isValidLatLng } from "@planchie/core/geo";
import { getGeoRegistry } from "@/lib/geo/execute";
import { geoOutcomeResponse } from "@/lib/geo/respond";

/**
 * GET /api/geo/reverse?lat=&lng= — provider-agnostic reverse geocoding.
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const lat = Number(url.searchParams.get("lat"));
  const lng = Number(url.searchParams.get("lng"));

  if (!isValidLatLng(lat, lng)) {
    return NextResponse.json(
      { ok: false, code: "INVALID_ARGUMENT", message_fa: "مختصات معتبر نیست" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const outcome = await getGeoRegistry().reverse({ lat, lng });
  return geoOutcomeResponse(outcome, (data) => ({ result: data }));
}
