import { NextResponse } from "next/server";
import { getGeoRegistry } from "@/lib/geo/execute";
import { geoOutcomeResponse } from "@/lib/geo/respond";

/**
 * GET /api/neshan/region/[provinceId]/cities
 * Cities of a province (7-day cache) via the provider-agnostic registry.
 */
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ provinceId: string }> },
) {
  const { provinceId } = await params;
  if (!provinceId) {
    return NextResponse.json(
      { ok: false, code: "INVALID_ARGUMENT", message_fa: "شناسهٔ استان نامعتبر است." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }
  const outcome = await getGeoRegistry().cities(provinceId);
  return geoOutcomeResponse(outcome, (data) => ({ items: data }));
}
