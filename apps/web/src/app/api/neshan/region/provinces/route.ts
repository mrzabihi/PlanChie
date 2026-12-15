import { getGeoRegistry } from "@/lib/geo/execute";
import { geoOutcomeResponse } from "@/lib/geo/respond";

/**
 * GET /api/neshan/region/provinces
 * Administrative divisions (7-day cache) via the provider-agnostic registry.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const outcome = await getGeoRegistry().provinces();
  return geoOutcomeResponse(outcome, (data) => ({ items: data }));
}
