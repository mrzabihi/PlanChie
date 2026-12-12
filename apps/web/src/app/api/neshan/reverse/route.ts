import { NextResponse } from "next/server";
import {
  isValidLatLng,
  parseReverseResponse,
  reverseRequestSpec,
} from "@planchie/core/geo";
import { cachedNeshanFetch } from "@/lib/neshan/fetch";
import { neshanErrorResponse } from "@/lib/neshan/respond";

/**
 * GET /api/neshan/reverse?lat=&lng=
 * Reverse geocoding (1-hour cache).
 */
export const dynamic = "force-dynamic";

const TTL_MS = 60 * 60_000;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const lat = Number(url.searchParams.get("lat"));
  const lng = Number(url.searchParams.get("lng"));

  if (!isValidLatLng(lat, lng)) {
    return NextResponse.json(
      { ok: false, code: "INVALID_ARGUMENT", message_fa: "مختصات معتبر نیست." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const raw = await cachedNeshanFetch<unknown>(
      "geocoding",
      reverseRequestSpec(lat, lng),
      TTL_MS,
    );
    return NextResponse.json(
      { ok: true, result: parseReverseResponse(raw) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return neshanErrorResponse(err);
  }
}
