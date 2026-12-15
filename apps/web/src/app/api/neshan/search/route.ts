import { NextResponse } from "next/server";
import { isValidLatLng } from "@planchie/core/geo";
import { getGeoRegistry } from "@/lib/geo/execute";
import { geoOutcomeResponse } from "@/lib/geo/respond";

/**
 * GET /api/neshan/search?term=&lat=&lng=
 * Backward-compatible alias for /api/geo/search — delegates to the same
 * provider-agnostic execution path (registry → governance → cache → provider).
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const term = url.searchParams.get("term") ?? "";
  const lat = Number(url.searchParams.get("lat"));
  const lng = Number(url.searchParams.get("lng"));

  if (!term.trim() || !isValidLatLng(lat, lng)) {
    return NextResponse.json(
      { ok: false, code: "INVALID_ARGUMENT", message_fa: "متن جست‌وجو و مختصات مرکز الزامی است." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const outcome = await getGeoRegistry().search(term, { lat, lng });
  return geoOutcomeResponse(outcome, (data) => ({ results: data }));
}
