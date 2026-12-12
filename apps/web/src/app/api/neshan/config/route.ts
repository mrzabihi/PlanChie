import { NextResponse } from "next/server";
import { readNeshanConfig } from "@planchie/core/geo";

/**
 * GET /api/neshan/config — public, non-secret readiness snapshot for the
 * frontend (hide/show map & search UI honestly). Never returns any key.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const c = readNeshanConfig();
  return NextResponse.json(
    {
      ok: true,
      configured: c.configured,
      map: { keyPresent: c.mapKey !== null },
      services: c.services,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
