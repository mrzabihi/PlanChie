/**
 * D04/D07 — discovery analytics ingest route (directive §۵).
 *
 * Public by design (browsing works without signup), rate-limited per IP, and
 * accepts only the allowlisted non-identifying payload. Success events are
 * refused here — they are recorded only from server-confirmed write routes.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  devListDiscoveryEvents,
  devResetDiscoveryEvents,
  devResetRateLimits,
} from "@planchie/core";
import { POST } from "./route";

function post(body: unknown, ip = "10.0.0.1"): Request {
  return new Request("http://localhost:3000/api/discovery/events", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

describe("D04/D07 — discovery analytics ingest", () => {
  beforeEach(() => {
    devResetRateLimits();
    devResetDiscoveryEvents();
  });

  afterEach(() => {
    devResetRateLimits();
    devResetDiscoveryEvents();
  });

  it("accepts an allowlisted event and returns 202", async () => {
    const res = await POST(
      post({ name: "discovery_view", payload: { origin: "/discover", countBucket: "1-10" } }),
    );
    expect(res.status).toBe(202);
    const body = (await res.json()) as { accepted: number; rejected: number };
    expect(body).toEqual({ accepted: 1, rejected: 0 });
    expect(devListDiscoveryEvents()).toHaveLength(1);
  });

  it("accepts a batch and reports per-event accepted/rejected counts", async () => {
    const res = await POST(
      post([
        { name: "filter_applied", payload: { origin: "/discover", filterKeys: ["world"] } },
        { name: "not_an_event" },
        { name: "detail_opened", payload: { origin: "/discover", kind: "event" } },
      ]),
    );
    expect(res.status).toBe(202);
    const body = (await res.json()) as { accepted: number; rejected: number };
    expect(body).toEqual({ accepted: 2, rejected: 1 });
  });

  it("rejects an event carrying a forbidden field", async () => {
    const res = await POST(
      post({ name: "filter_applied", payload: { origin: "/discover", q: "متن جست‌وجو" } }),
    );
    expect(res.status).toBe(202);
    const body = (await res.json()) as { accepted: number; rejected: number };
    expect(body).toEqual({ accepted: 0, rejected: 1 });
    expect(devListDiscoveryEvents()).toHaveLength(0);
  });

  it("refuses success events from the client ingest path", async () => {
    const res = await POST(
      post([
        { name: "plan_stop_added", payload: { origin: "/discover" } },
        { name: "join_requested", payload: { origin: "/discover" } },
        { name: "booking_confirmed", payload: { origin: "/discover" } },
      ]),
    );
    const body = (await res.json()) as { accepted: number; rejected: number };
    expect(body).toEqual({ accepted: 0, rejected: 3 });
    expect(devListDiscoveryEvents()).toHaveLength(0);
  });

  it("returns 422 for a malformed JSON body", async () => {
    const req = new Request("http://localhost:3000/api/discovery/events", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.1" },
      body: "{not json",
    });
    const res = await POST(req);
    expect(res.status).toBe(422);
  });

  it("blocks after the per-IP rate limit with Retry-After", async () => {
    let last: Response | null = null;
    for (let i = 0; i < 121; i += 1) {
      last = await POST(post({ name: "discovery_view", payload: { origin: "/discover" } }));
    }
    expect(last?.status).toBe(429);
    expect(Number(last?.headers.get("retry-after"))).toBeGreaterThan(0);
  });
});
