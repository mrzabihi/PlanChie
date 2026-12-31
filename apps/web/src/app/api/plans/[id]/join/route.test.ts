/**
 * D07 — join / request-membership API: auth, admission policy, capacity,
 * idempotency, paid-plan guard, and rate limiting. Runs on the dev stores.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const currentUser = vi.fn();

vi.mock("@/lib/auth/current-user", () => ({
  getCurrentUser: () => currentUser(),
}));

import {
  devCreatePlan,
  devResetMembershipStore,
  devResetRateLimits,
} from "@planchie/core";
import { POST } from "./route";

const HOST = "00000000-0000-4000-8000-0000000000aa";
const GUEST = "00000000-0000-4000-8000-0000000000bb";

function seedPlan(over: {
  hostId?: string;
  status?: string;
  joinPolicy?: "open" | "approval" | "invite_only";
  priceModel?: "free" | "paid";
  capacity?: number | null;
} = {}) {
  return devCreatePlan({
    hostId: over.hostId ?? HOST,
    title: "پلن تست",
    description: "توضیح",
    world: "موسیقی",
    deliveryMode: "onsite",
    visibility: "public",
    priceModel: over.priceModel ?? "free",
    joinPolicy: over.joinPolicy ?? "open",
    hostModel: "individual",
    status: over.status ?? "published",
    capacity: over.capacity === undefined ? 10 : over.capacity,
  });
}

function post(planId: string): Request {
  return new Request(`http://localhost:3000/api/plans/${planId}/join`, {
    method: "POST",
    headers: { "x-forwarded-for": "10.0.0.2" },
  });
}

const params = (id: string) => ({ params: Promise.resolve({ id }) });

describe("D07 — join plan API", () => {
  beforeEach(() => {
    process.env.AUTH_DEV_MODE = "1";
    devResetRateLimits();
    devResetMembershipStore();
    const g = globalThis as unknown as { __planchieDevPlanStore?: unknown };
    delete g.__planchieDevPlanStore;
    currentUser.mockResolvedValue({
      userId: GUEST,
      sessionId: "s1",
      role: "user",
      reviewWorlds: null,
    });
  });

  afterEach(() => {
    delete process.env.AUTH_DEV_MODE;
    devResetRateLimits();
    devResetMembershipStore();
    vi.clearAllMocks();
  });

  it("rejects an unauthenticated caller with 401", async () => {
    currentUser.mockResolvedValue(null);
    const plan = seedPlan();
    const res = await POST(post(plan.id), params(plan.id));
    expect(res.status).toBe(401);
    expect(((await res.json()) as { code: string }).code).toBe("UNAUTHENTICATED");
  });

  it("joins an open free plan and bumps seats once", async () => {
    const plan = seedPlan();
    const res = await POST(post(plan.id), params(plan.id));
    expect(res.status).toBe(201);
    const body = (await res.json()) as {
      outcome: string;
      relation: string;
      seatsTaken: number;
    };
    expect(body.outcome).toBe("joined");
    expect(body.relation).toBe("member");
    expect(body.seatsTaken).toBe(1);
  });

  it("is idempotent on a repeat join (200, already, no second seat)", async () => {
    const plan = seedPlan();
    await POST(post(plan.id), params(plan.id));
    const second = await POST(post(plan.id), params(plan.id));
    expect(second.status).toBe(200);
    const body = (await second.json()) as { outcome: string; seatsTaken: number };
    expect(body.outcome).toBe("already");
    expect(body.seatsTaken).toBe(1);
  });

  it("creates a pending request for an approval plan without taking a seat", async () => {
    const plan = seedPlan({ joinPolicy: "approval" });
    const res = await POST(post(plan.id), params(plan.id));
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      outcome: string;
      relation: string;
      seatsTaken: number;
    };
    expect(body.outcome).toBe("requested");
    expect(body.relation).toBe("request_sent");
    expect(body.seatsTaken).toBe(0);
  });

  it("refuses an invite-only plan with 403", async () => {
    const plan = seedPlan({ joinPolicy: "invite_only" });
    const res = await POST(post(plan.id), params(plan.id));
    expect(res.status).toBe(403);
  });

  it("refuses a paid plan with 402 (payment is a separate verified flow)", async () => {
    const plan = seedPlan({ priceModel: "paid" });
    const res = await POST(post(plan.id), params(plan.id));
    expect(res.status).toBe(402);
    expect(((await res.json()) as { code: string }).code).toBe("PAYMENT_REQUIRED");
  });

  it("refuses a full plan with 409 CAPACITY_FULL", async () => {
    const plan = seedPlan({ capacity: 1 });
    await POST(post(plan.id), params(plan.id));
    currentUser.mockResolvedValue({
      userId: "00000000-0000-4000-8000-0000000000dd",
      sessionId: "s2",
      role: "user",
      reviewWorlds: null,
    });
    const res = await POST(post(plan.id), params(plan.id));
    expect(res.status).toBe(409);
    expect(((await res.json()) as { code: string }).code).toBe("CAPACITY_FULL");
  });

  it("refuses the host joining their own plan with 422", async () => {
    const plan = seedPlan();
    currentUser.mockResolvedValue({
      userId: HOST,
      sessionId: "s3",
      role: "host",
      reviewWorlds: null,
    });
    const res = await POST(post(plan.id), params(plan.id));
    expect(res.status).toBe(422);
  });

  it("returns 404 for an unknown plan", async () => {
    const res = await POST(post("missing-plan"), params("missing-plan"));
    expect(res.status).toBe(404);
  });

  it("blocks after the rate limit with 429", async () => {
    const plan = seedPlan();
    let last: Response | null = null;
    for (let i = 0; i < 21; i += 1) {
      last = await POST(post(plan.id), params(plan.id));
    }
    expect(last?.status).toBe(429);
    expect(((await last?.json()) as { code: string }).code).toBe("RATE_LIMITED");
  });
});
