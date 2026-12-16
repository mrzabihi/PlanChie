import { NextResponse } from "next/server";
import { getGeoRegistry } from "@/lib/geo/execute";
import { geoOutcomeResponse } from "@/lib/geo/respond";

/**
 * GET /api/neshan/geocode?address=
 * Forward geocoding (1-hour cache) via the provider-agnostic registry.
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const address = url.searchParams.get("address") ?? "";

  if (!address.trim()) {
    return NextResponse.json(
      { ok: false, code: "INVALID_ARGUMENT", message_fa: "نشانی وارد نشده است." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const outcome = await getGeoRegistry().geocode(address);
  return geoOutcomeResponse(outcome, (data) => ({ result: data }));
}
