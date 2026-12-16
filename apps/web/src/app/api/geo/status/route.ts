import { NextResponse } from "next/server";
import { geoStatusSnapshot } from "@/lib/geo/execute";

/**
 * GET /api/geo/status — public, non-secret readiness snapshot for the
 * provider-agnostic location layer. Never returns any key.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(geoStatusSnapshot(), {
    headers: { "Cache-Control": "no-store" },
  });
}
