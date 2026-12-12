import { NextResponse } from "next/server";
import { geocodeRequestSpec } from "@planchie/core/geo";
import { cachedNeshanFetch } from "@/lib/neshan/fetch";
import { neshanErrorResponse } from "@/lib/neshan/respond";

/**
 * GET /api/neshan/geocode?address=
 * Forward geocoding (1-hour cache). The upstream response is passed through
 * unchanged until its exact shape is confirmed against a live key.
 */
export const dynamic = "force-dynamic";

const TTL_MS = 60 * 60_000;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const address = url.searchParams.get("address") ?? "";

  if (!address.trim()) {
    return NextResponse.json(
      { ok: false, code: "INVALID_ARGUMENT", message_fa: "نشانی وارد نشده است." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const raw = await cachedNeshanFetch<unknown>(
      "geocoding",
      geocodeRequestSpec(address),
      TTL_MS,
    );
    return NextResponse.json(
      { ok: true, result: raw },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return neshanErrorResponse(err);
  }
}
