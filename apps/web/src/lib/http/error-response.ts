import { NextResponse } from "next/server";
import { AppError } from "@planchie/shared";

/**
 * SE05 — turn an AppError into a JSON response, adding a visible `Retry-After`
 * header when the error is a rate limit. The body already carries
 * `details.retryAfterSeconds`; the header lets any HTTP client (and the
 * browser) see the wait without parsing the body.
 */
export function appErrorResponse(err: AppError): NextResponse {
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  if (err.code === "RATE_LIMITED") {
    const details = err.details as { retryAfterSeconds?: number } | undefined;
    const seconds = details?.retryAfterSeconds;
    if (typeof seconds === "number" && seconds > 0) {
      headers["Retry-After"] = String(seconds);
    }
  }
  return NextResponse.json(err.toJSON(), { status: err.httpStatus, headers });
}
