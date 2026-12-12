import { NextResponse } from "next/server";
import {
  directionRequestSpec,
  parseDirectionResponse,
  parseLatLng,
  type NeshanVehicle,
} from "@planchie/core/geo";
import { neshanFetch } from "@/lib/neshan/fetch";
import { neshanErrorResponse } from "@/lib/neshan/respond";

/**
 * GET /api/neshan/direction?origin=lat,lng&destination=lat,lng&type=car|motorcycle&alternative=1|0
 * Live routing — never cached (traffic is time-sensitive).
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = parseLatLng(url.searchParams.get("origin"));
  const destination = parseLatLng(url.searchParams.get("destination"));

  if (!origin || !destination) {
    return NextResponse.json(
      { ok: false, code: "INVALID_ARGUMENT", message_fa: "مبدأ و مقصد الزامی است." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const vehicle: NeshanVehicle =
    url.searchParams.get("type") === "motorcycle" ? "motorcycle" : "car";
  const alternative = url.searchParams.get("alternative") !== "0";

  try {
    const raw = await neshanFetch<unknown>(
      "routing",
      directionRequestSpec({ origin, destination, vehicle, alternative }),
    );
    return NextResponse.json(
      { ok: true, ...parseDirectionResponse(raw) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return neshanErrorResponse(err);
  }
}
