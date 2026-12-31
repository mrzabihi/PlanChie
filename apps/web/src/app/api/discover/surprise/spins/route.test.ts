/**
 * «غافلگیرم کن» — public spin API contract (directive §۵).
 *
 * Covers: Idempotency-Key required, client cannot inject a winner, the initial
 * response never leaks the result before reveal, owner-only read (IDOR → 404),
 * and private no-store caching.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const currentUser = vi.fn();

vi.mock("@/lib/auth/current-user", () => ({
  getCurrentUser: () => currentUser(),
}));

import {
  devCreatePlan,
  devResetPlanStore,
  devResetRateLimits,
  devUpdatePlan,
} from "@planchie/core";
import {
  devGetWheelPolicy,
  devResetSurpriseWheel,
  devSetWheelPolicy,
} from "@planchie/core/discovery/surprise-wheel";
import { POST } from "./route";
import { GET } from "./[id]/route";

const HOST = "00000000-0000-4000-8000-0000000000aa";
const OTHER = "00000000-0000-4000-8000-0000000000bb";

function seedPlan() {
  const plan = devCreatePlan({
    hostId: HOST,
    title: "پلن گردونه",
    description: "توضیح",
    world: "موسیقی",
    deliveryMode: "onsite",
    visibility: "public",
    priceModel: "free",
    joinPolicy: "open",
    hostModel: "individual",
    status: "published",
    capacity: 10,
  });
  // `devCreatePlan` always leaves `publishedAt` null; the discovery universe
  // (`devListPublishedPublic`) only includes plans with a publish timestamp,
  // so a published seed must set it explicitly or the wheel sees no content.
  return devUpdatePlan(plan.id, { publishedAt: new Date().toISOString() }) ?? plan;
}

function post(body: unknown, key: string | null, ip = "10.0.0.9"): Request {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    "x-forwarded-for": ip,
  };
  if (key !== null) headers["Idempotency-Key"] = key;
  return new Request("http://localhost:3000/api/discover/surprise/spins", {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

describe("surprise wheel — spin API", () => {
  beforeEach(() => {
    process.env.AUTH_DEV_MODE = "1";
    devResetRateLimits();
    devResetSurpriseWheel();
    // The default policy window is 09:00–23:00 Tehran; CI runs at any hour,
    // so pin the window open for the whole day to keep the contract test
    // deterministic instead of failing whenever the runner is at night.
    devSetWheelPolicy({ ...devGetWheelPolicy(), windowStartHour: 0, windowEndHour: 24 });
    devResetPlanStore();
    currentUser.mockResolvedValue(null);
    seedPlan();
  });

  afterEach(() => {
    devResetRateLimits();
    devResetSurpriseWheel();
    devResetPlanStore();
  });

  it("requires an Idempotency-Key header", async () => {
    const res = await POST(post({}, null));
    expect(res.status).toBe(422);
  });

  it("returns 201 with only timing fields — never the result before reveal", async () => {
    const res = await POST(post({}, "key-00000001"));
    expect(res.status).toBe(201);
    const body = (await res.json()) as Record<string, unknown>;
    expect(typeof body.spinId).toBe("string");
    expect(body.status).toBe("pending");
    expect(typeof body.revealAt).toBe("string");
    expect(body.result).toBeUndefined();
    expect(body.winner).toBeUndefined();
    expect(res.headers.get("cache-control")).toContain("no-store");
  });

  it("ignores a client-injected winner/weight/value/id", async () => {
    const res = await POST(
      post(
        { winner: { type: "gift", id: "x" }, weight: 999, value: 1000000, id: "forced" },
        "key-00000002",
      ),
    );
    expect(res.status).toBe(201);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.result).toBeUndefined();
  });

  it("returns the same spin for a repeated Idempotency-Key", async () => {
    const a = await POST(post({}, "key-00000003"));
    const b = await POST(post({}, "key-00000003"));
    const ja = (await a.json()) as { spinId: string };
    const jb = (await b.json()) as { spinId: string };
    expect(ja.spinId).toBe(jb.spinId);
  });

  it("is pending before revealAt and revealed after it", async () => {
    const start = await POST(post({}, "key-00000004"));
    const { spinId } = (await start.json()) as { spinId: string };

    const early = await GET(
      new Request(`http://localhost:3000/api/discover/surprise/spins/${spinId}`),
      { params: Promise.resolve({ id: spinId }) },
    );
    expect(early.status).toBe(200);
    const earlyBody = (await early.json()) as { status: string; result?: unknown };
    expect(earlyBody.status).toBe("pending");
    expect(earlyBody.result ?? null).toBeNull();

    // Advance the clock past the 5s reveal window.
    const realNow = Date.now;
    Date.now = () => realNow() + 6000;
    try {
      const late = await GET(
        new Request(`http://localhost:3000/api/discover/surprise/spins/${spinId}`),
        { params: Promise.resolve({ id: spinId }) },
      );
      const lateBody = (await late.json()) as { status: string; result?: unknown };
      expect(lateBody.status).toBe("revealed");
      expect(lateBody.result).toBeTruthy();
    } finally {
      Date.now = realNow;
    }
  });

  it("returns 404 when another user reads the spin (IDOR)", async () => {
    currentUser.mockResolvedValue({ userId: HOST });
    const start = await POST(post({}, "key-00000005"));
    const { spinId } = (await start.json()) as { spinId: string };

    currentUser.mockResolvedValue({ userId: OTHER });
    const res = await GET(
      new Request(`http://localhost:3000/api/discover/surprise/spins/${spinId}`),
      { params: Promise.resolve({ id: spinId }) },
    );
    expect(res.status).toBe(404);
  });

  it("sets private no-store on the owner read", async () => {
    currentUser.mockResolvedValue({ userId: HOST });
    const start = await POST(post({}, "key-00000006"));
    const { spinId } = (await start.json()) as { spinId: string };
    const res = await GET(
      new Request(`http://localhost:3000/api/discover/surprise/spins/${spinId}`),
      { params: Promise.resolve({ id: spinId }) },
    );
    expect(res.headers.get("cache-control")).toContain("no-store");
  });
});
