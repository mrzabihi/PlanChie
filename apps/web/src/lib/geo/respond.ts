import { NextResponse } from "next/server";
import { geoHttpStatus, type GeoOutcome } from "@planchie/core/geo";

/**
 * Turn a `GeoOutcome` from the registry into a consistent JSON response.
 * Success: `{ ok: true, ...payload, provider, cached }`.
 * Failure: `{ ok: false, code, message_fa }` with the mapped HTTP status.
 * Never a fabricated success, never a raw upstream stack trace.
 */
export function geoOutcomeResponse<T>(
  outcome: GeoOutcome<T>,
  shape: (data: T) => Record<string, unknown>,
): NextResponse {
  if (outcome.ok) {
    return NextResponse.json(
      { ok: true, ...shape(outcome.data), provider: outcome.provider, cached: outcome.cached },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  return NextResponse.json(
    { ok: false, code: outcome.error.code, message_fa: outcome.error.message_fa },
    { status: geoHttpStatus(outcome.error.code), headers: { "Cache-Control": "no-store" } },
  );
}
