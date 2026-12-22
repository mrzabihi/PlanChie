/**
 * SE05 — «وقتی زیاد درخواست می‌دهم، محدودیت را ببینم و بعدش دوباره بتوانم».
 *
 * The limit is checked before expensive work, the blocked caller gets a
 * visible retry-after, and the same caller recovers once the window passes.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  devResetRateLimits,
  rateLimitAllow,
  rateLimitCheck,
  rateLimitRetryAfterSeconds,
} from "./dev-store";
import { Errors } from "@planchie/shared";

describe("SE05 — rate limit check with visible retry-after", () => {
  beforeEach(() => {
    devResetRateLimits();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-21T10:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
    devResetRateLimits();
  });

  it("allows up to the limit, then blocks with a positive retry-after", () => {
    const key = "search:ip:1.2.3.4";
    for (let i = 0; i < 3; i += 1) {
      expect(rateLimitCheck(key, 3, 60_000).allowed).toBe(true);
    }
    const blocked = rateLimitCheck(key, 3, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    expect(blocked.retryAfterSeconds).toBeLessThanOrEqual(60);
  });

  it("retry-after counts down as the window elapses", () => {
    const key = "otp:request:abc";
    rateLimitAllow(key, 1, 10_000);
    expect(rateLimitCheck(key, 1, 10_000).allowed).toBe(false);
    const first = rateLimitRetryAfterSeconds(key, 1, 10_000);
    vi.advanceTimersByTime(4_000);
    const later = rateLimitRetryAfterSeconds(key, 1, 10_000);
    expect(later).toBeLessThan(first);
    expect(later).toBeGreaterThan(0);
  });

  it("recovers once the window passes", () => {
    const key = "invite:unlock:x:ip";
    expect(rateLimitCheck(key, 2, 5_000).allowed).toBe(true);
    expect(rateLimitCheck(key, 2, 5_000).allowed).toBe(true);
    expect(rateLimitCheck(key, 2, 5_000).allowed).toBe(false);
    vi.advanceTimersByTime(5_001);
    expect(rateLimitCheck(key, 2, 5_000).allowed).toBe(true);
  });

  it("keys are independent (one caller's limit does not block another)", () => {
    expect(rateLimitCheck("search:ip:a", 1, 60_000).allowed).toBe(true);
    expect(rateLimitCheck("search:ip:a", 1, 60_000).allowed).toBe(false);
    expect(rateLimitCheck("search:ip:b", 1, 60_000).allowed).toBe(true);
  });

  it("Errors.rateLimited carries retryAfterSeconds in details", () => {
    const err = Errors.rateLimited(42);
    expect(err.code).toBe("RATE_LIMITED");
    expect(err.httpStatus).toBe(429);
    expect(err.toJSON().details).toEqual({ retryAfterSeconds: 42 });
  });

  it("Errors.rateLimited without a number omits details", () => {
    const err = Errors.rateLimited();
    expect(err.toJSON().details).toBeUndefined();
  });
});
