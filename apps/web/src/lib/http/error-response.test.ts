/**
 * SE05 — a rate-limited AppError becomes a 429 with a visible Retry-After
 * header and the retry-after in the JSON body.
 */
import { describe, expect, it } from "vitest";
import { Errors } from "@planchie/shared";
import { appErrorResponse } from "./error-response";
import { parseRetryAfter } from "@/lib/search-status";

describe("SE05 — appErrorResponse", () => {
  it("adds Retry-After for a rate limit with a retry-after", async () => {
    const res = appErrorResponse(Errors.rateLimited(37));
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("37");
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = (await res.json()) as { code: string; details?: { retryAfterSeconds?: number } };
    expect(body.code).toBe("RATE_LIMITED");
    expect(body.details?.retryAfterSeconds).toBe(37);
  });

  it("omits Retry-After when no retry-after is known", () => {
    const res = appErrorResponse(Errors.rateLimited());
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBeNull();
  });

  it("does not add Retry-After for non-rate-limit errors", () => {
    const res = appErrorResponse(Errors.unauthenticated());
    expect(res.status).toBe(401);
    expect(res.headers.get("retry-after")).toBeNull();
  });

  it("parseRetryAfter reads delta-seconds and rejects junk", () => {
    expect(parseRetryAfter("12")).toBe(12);
    expect(parseRetryAfter(" 7 ")).toBe(7);
    expect(parseRetryAfter(null)).toBe(0);
    expect(parseRetryAfter("abc")).toBe(0);
    expect(parseRetryAfter("0")).toBe(0);
    expect(parseRetryAfter("-5")).toBe(0);
  });
});
