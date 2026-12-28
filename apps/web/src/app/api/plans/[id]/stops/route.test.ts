/**
 * D08 — plan stops API: auth, host-only permission, idempotency, validation,
 * and rate limiting. Runs against the dev (no-DB) stores.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const currentUser = vi.fn();

vi.mock("@/lib/auth/current-user", () => ({
  getCurrentUser: () => currentUser(),
}));

import {
  devCreatePlan,
  devResetRateLimits,
  devResetStopStore,
} from "@planchie/core";
import { GET, POST } from "./route";

const HOST = "00000000-0000-4000-8000-0000000000aa";
const OTHER = "00000000-0000-4000-8000-0000000000cc";

function seedPlan(over: { hostId?: string; status?: string } = {}) {
  return devCreatePlan({
    hostId: over.hostId ?? HOST,
    title: "پلن تست",
    description: "توضیح",
    world: "موسیقی",
    deliveryMode: "onsite",
    visibility: "public",
    priceModel: "free",
    joinPolicy: "open",
    hostModel: "individual",
    status: over.status ?? "draft",
    capacity: 10,
  });
}

function post(planId: string, body: unknown): Request {
  return new Request(`http://localhost:3000/api/plans/${planId}/stops`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.1" },
    body: JSON.stringify(body),
  });
}

function get(planId: string): Request {
  return new Request(`http://localhost:3000/api/plans/${planId}/stops`, {
    method: "GET",
    headers: { "x-forwarded-for": "10.0.0.1" },
  });
}

const params = (id: string) => ({ params: Promise.resolve({ id }) });

const validBody = {
  planVersion: 1,
  source: { kind: "event", id: "e1", occurrenceId: "o1", venueId: "v1" },
  title: "سانس اول",
  startsAt: "2026-12-23T14:30:00.000Z",
  endsAt: "2026-12-23T15:30:00.000Z",
  expectedSessionStartsAt: null,
};

describe("D08 — plan stops API", () => {
  beforeEach(() => {
    process.env.AUTH_DEV_MODE = "1";
    devResetRateLimits();
    devResetStopStore();
    const g = globalThis as unknown as { __planchieDevPlanStore?: unknown };
    delete g.__planchieDevPlanStore;
    currentUser.mockResolvedValue({
      userId: HOST,
      sessionId: "s1",
      role: "host",
      reviewWorlds: null,
    });
  });

  afterEach(() => {
    delete process.env.AUTH_DEV_MODE;
    devResetRateLimits();
    devResetStopStore();
    vi.clearAllMocks();
  });

  it("rejects an unauthenticated caller with 401", async () => {
    currentUser.mockResolvedValue(null);
    const plan = seedPlan();
    const res = await POST(post(plan.id, validBody), params(plan.id));
    expect(res.status).toBe(401);
    const body = (await res.json()) as { code: string };
    expect(body.code).toBe("UNAUTHENTICATED");
  });

  it("adds a stop for the host and returns 201", async () => {
    const plan = seedPlan();
    const res = await POST(post(plan.id, validBody), params(plan.id));
    expect(res.status).toBe(201);
    const body = (await res.json()) as {
      created: boolean;
      stop: { planId: string; title: string; source: { kind: string; id: string } };
    };
    expect(body.created).toBe(true);
    expect(body.stop.planId).toBe(plan.id);
    expect(body.stop.title).toBe("سانس اول");
    expect(body.stop.source).toMatchObject({ kind: "event", id: "e1" });
  });

  it("is idempotent on a repeat request (200, same stop, no duplicate)", async () => {
    const plan = seedPlan();
    const first = await POST(post(plan.id, validBody), params(plan.id));
    expect(first.status).toBe(201);
    const firstBody = (await first.json()) as { stop: { id: string } };

    const second = await POST(post(plan.id, validBody), params(plan.id));
    expect(second.status).toBe(200);
    const secondBody = (await second.json()) as { created: boolean; stop: { id: string } };
    expect(secondBody.created).toBe(false);
    expect(secondBody.stop.id).toBe(firstBody.stop.id);

    const list = await GET(get(plan.id), params(plan.id));
    const listBody = (await list.json()) as { stops: unknown[] };
    expect(listBody.stops).toHaveLength(1);
  });

  it("forbids a non-host from adding or listing stops", async () => {
    const plan = seedPlan();
    currentUser.mockResolvedValue({
      userId: OTHER,
      sessionId: "s2",
      role: "host",
      reviewWorlds: null,
    });
    const add = await POST(post(plan.id, validBody), params(plan.id));
    expect(add.status).toBe(403);
    const list = await GET(get(plan.id), params(plan.id));
    expect(list.status).toBe(403);
  });

  it("rejects a stop on a non-editable plan with 409", async () => {
    const plan = seedPlan({ status: "completed" });
    const res = await POST(post(plan.id, validBody), params(plan.id));
    expect(res.status).toBe(409);
    const body = (await res.json()) as { code: string };
    expect(body.code).toBe("CONFLICT");
  });

  it("returns 404 for an unknown plan", async () => {
    const res = await POST(post("missing-plan", validBody), params("missing-plan"));
    expect(res.status).toBe(404);
  });

  it("rejects an invalid body with 422", async () => {
    const plan = seedPlan();
    const res = await POST(post(plan.id, { planVersion: "x" }), params(plan.id));
    expect(res.status).toBe(422);
    const body = (await res.json()) as { code: string };
    expect(body.code).toBe("VALIDATION_FAILED");
  });

  it("blocks after the rate limit with Retry-After", async () => {
    const plan = seedPlan();
    let last: Response | null = null;
    for (let i = 0; i < 31; i += 1) {
      last = await POST(post(plan.id, validBody), params(plan.id));
    }
    expect(last?.status).toBe(429);
    expect(Number(last?.headers.get("retry-after"))).toBeGreaterThan(0);
    const body = (await last?.json()) as { code: string };
    expect(body.code).toBe("RATE_LIMITED");
  });
});
