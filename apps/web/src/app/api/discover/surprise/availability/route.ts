import { NextResponse } from "next/server";
import { parseDiscoveryFilters } from "@planchie/core";
import { getWheelAvailability } from "@planchie/core/discovery/surprise-wheel";
import { getCurrentUser } from "@/lib/auth/current-user";
import { appErrorResponse } from "@/lib/http/error-response";
import { clientIp } from "@/lib/http/client-ip";
import { rateLimitCheck } from "@planchie/core";
import { Errors } from "@planchie/shared";

/**
 * GET /api/discover/surprise/availability — light pre-spin check.
 *
 * Returns the wheel status, spin permission, available types and a limitation
 * reason for the current discovery filters. No spin is created. Identity comes
 * from the server session (never from the query string).
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const rate = rateLimitCheck(`surprise:availability:${clientIp(req)}`, 60, 60_000);
  if (!rate.allowed) {
    return appErrorResponse(Errors.rateLimited(rate.retryAfterSeconds));
  }

  const url = new URL(req.url);
  const filters = parseDiscoveryFilters(url.searchParams);
  const placementParam = url.searchParams.get("placement");
  const placement = placementParam === "home" || placementParam === "discover" ? placementParam : undefined;
  const user = await getCurrentUser();
  const availability = getWheelAvailability(
    filters,
    { userId: user?.userId ?? null },
    Date.now(),
    placement,
  );

  return NextResponse.json(availability, {
    status: 200,
    headers: { "Cache-Control": "private, no-store" },
  });
}
