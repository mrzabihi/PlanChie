import { NextResponse } from "next/server";
import { parseSearchResponse, searchRequestSpec, isValidLatLng } from "@planchie/core/geo";
import { cachedNeshanFetch } from "@/lib/neshan/fetch";
import { neshanErrorResponse } from "@/lib/neshan/respond";

/**
 * GET /api/neshan/search?term=&lat=&lng=
 * Place search (1-hour cache). Requires the Search service to be activated on
 * the Neshan key; otherwise it reports the honest 503 from the gate.
 */
export const dynamic = "force-dynamic";

const TTL_MS = 60 * 60_000;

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

  try {
    const raw = await cachedNeshanFetch<unknown>(
      "search",
      searchRequestSpec(term, lat, lng),
      TTL_MS,
    );
    return NextResponse.json(
      { ok: true, results: parseSearchResponse(raw) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return neshanErrorResponse(err);
  }
}
