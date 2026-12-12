import { NextResponse } from "next/server";
import { parseRegionList, provincesRequestSpec } from "@planchie/core/geo";
import { cachedNeshanFetch } from "@/lib/neshan/fetch";
import { neshanErrorResponse } from "@/lib/neshan/respond";

/**
 * GET /api/neshan/region/provinces
 * Administrative divisions (7-day cache; needs region activation on the key).
 */
export const dynamic = "force-dynamic";

const TTL_MS = 7 * 24 * 60 * 60_000;

export async function GET() {
  try {
    const raw = await cachedNeshanFetch<unknown>("region", provincesRequestSpec(), TTL_MS);
    return NextResponse.json(
      { ok: true, items: parseRegionList(raw) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return neshanErrorResponse(err);
  }
}
