/**
 * P0-3 — ticket issuance and the door scanner are rate-limited with a visible
 * Retry-After, checked before any work.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const currentUser = vi.fn();

vi.mock("@/lib/auth/current-user", () => ({
  getCurrentUser: () => currentUser(),
}));

vi.mock("@planchie/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@planchie/core")>();
  return {
    ...actual,
    issueTicket: vi.fn(async () => ({ id: "t1", planId: "p1" })),
    admitByCredential: vi.fn(async () => ({
      kind: "admitted",
      planTitle: "پلن آزمایشی",
      checkedInAt: "2026-12-26T10:00:00.000Z",
    })),
  };
});

import { devResetRateLimits } from "@planchie/core";
import { POST as issueTicketRoute } from "./route";
import { POST as checkInRoute } from "../check-in/route";

function post(url: string, body: unknown): Request {
  return new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.1" },
    body: JSON.stringify(body),
  });
}

describe("P0-3 — ticket and check-in rate limits", () => {
  beforeEach(() => {
    devResetRateLimits();
    currentUser.mockResolvedValue({ userId: "u1", sessionId: "s1", role: "host", reviewWorlds: null });
  });
  afterEach(() => {
    devResetRateLimits();
    vi.clearAllMocks();
  });

  it("blocks ticket issuance after the limit with Retry-After", async () => {
    let last: Response | null = null;
    for (let i = 0; i < 31; i += 1) {
      last = await issueTicketRoute(post("http://localhost:3000/api/tickets", { planId: "p1" }));
    }
    expect(last?.status).toBe(429);
    expect(Number(last?.headers.get("retry-after"))).toBeGreaterThan(0);
    const body = (await last?.json()) as { code: string };
    expect(body.code).toBe("RATE_LIMITED");
  });

  it("blocks the scanner after the limit with Retry-After", async () => {
    let last: Response | null = null;
    for (let i = 0; i < 121; i += 1) {
      last = await checkInRoute(
        post("http://localhost:3000/api/check-in", { credential: "PC1.x.y" }),
      );
    }
    expect(last?.status).toBe(429);
    expect(Number(last?.headers.get("retry-after"))).toBeGreaterThan(0);
  });

  it("still rejects an unauthenticated caller before the limit", async () => {
    currentUser.mockResolvedValue(null);
    const res = await issueTicketRoute(post("http://localhost:3000/api/tickets", { planId: "p1" }));
    expect(res.status).toBe(401);
  });
});
