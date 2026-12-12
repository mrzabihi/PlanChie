import { NextResponse } from "next/server";
import { citiesRequestSpec, parseRegionList } from "@planchie/core/geo";
import { cachedNeshanFetch } from "@/lib/neshan/fetch";
import { neshanErrorResponse } from "@/lib/neshan/respond";

/**
 * GET /api/neshan/region/[provinceId]/cities
 * Cities of a province (7-day cache).
 */
export const dynamic = "force-dynamic";

const TTL_MS = 7 * 24 * 60 * 60_000;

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
  try {
    const raw = await cachedNeshanFetch<unknown>(
      "region",
      citiesRequestSpec(provinceId),
      TTL_MS,
    );
    return NextResponse.json(
      { ok: true, items: parseRegionList(raw) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return neshanErrorResponse(err);
  }
}
