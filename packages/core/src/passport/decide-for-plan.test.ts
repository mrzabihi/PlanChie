import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { devResetPassportStore } from "./dev-store";
import { decideStampForPlan, listStamps } from "./usecase";
import { devCreatePlan } from "../plan/dev-store";

/**
 * PS03 — server-authoritative stamp decision for a REAL plan.
 *
 * The plan's end time comes from the server's own plan record, never from the
 * request. Before the end time an «earned» decision is rejected with a reason
 * and no row is written; after the end time only an explicit «earned» writes a
 * stamp. A repeated «earned» is idempotent (one row, `created: false`).
 */

const HOST = "00000000-0000-4000-8000-0000000000aa";
const MEMBER = "00000000-0000-4000-8000-0000000000bb";
const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 7, 10, 0, 0);

function seedPlan(endsAt: string | null, world = "موسیقی") {
  return devCreatePlan({
    hostId: HOST,
    title: "پلن تست",
    description: "توضیح",
    world,
    deliveryMode: "onsite",
    visibility: "public",
    priceModel: "free",
    joinPolicy: "open",
    hostModel: "individual",
    status: "published",
    capacity: 10,
    endsAt,
  });
}

describe("passport decide for a real plan (PS03)", () => {
  beforeEach(() => {
    process.env.NODE_ENV = "test";
    process.env.AUTH_DEV_MODE = "1";
    devResetPassportStore();
    const g = globalThis as unknown as { __planchieDevPlanStore?: unknown };
    delete g.__planchieDevPlanStore;
  });

  afterEach(() => {
    delete process.env.AUTH_DEV_MODE;
    devResetPassportStore();
  });

  it("rejects «earned» before the experience has ended (server-side)", async () => {
    const plan = seedPlan(new Date(NOW + HOUR).toISOString());
    const r = await decideStampForPlan(MEMBER, plan.id, "earned", NOW);
    expect(r.stamp).toBeNull();
    expect(r.created).toBe(false);
    expect(r.reason_fa).toContain("تمام نشده");
    expect(await listStamps(MEMBER)).toHaveLength(0);
  });

  it("issues a stamp after the experience has ended with explicit «earned»", async () => {
    const plan = seedPlan(new Date(NOW - HOUR).toISOString(), "شبانه");
    const r = await decideStampForPlan(MEMBER, plan.id, "earned", NOW);
    expect(r.stamp).not.toBeNull();
    expect(r.created).toBe(true);
    expect(r.reason_fa).toBeNull();
    expect(r.stamp?.world).toBe("شبانه");
    expect(await listStamps(MEMBER)).toHaveLength(1);
  });

  it("a repeated «earned» is idempotent — one row, created: false", async () => {
    const plan = seedPlan(new Date(NOW - HOUR).toISOString());
    const first = await decideStampForPlan(MEMBER, plan.id, "earned", NOW);
    const second = await decideStampForPlan(MEMBER, plan.id, "earned", NOW);
    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.stamp?.planId).toBe(plan.id);
    expect(await listStamps(MEMBER)).toHaveLength(1);
  });

  it("«skipped» and «deferred» never write a stamp", async () => {
    const plan = seedPlan(new Date(NOW - HOUR).toISOString());
    const skipped = await decideStampForPlan(MEMBER, plan.id, "skipped", NOW);
    const deferred = await decideStampForPlan(MEMBER, plan.id, "deferred", NOW);
    expect(skipped.stamp).toBeNull();
    expect(deferred.stamp).toBeNull();
    expect(skipped.created).toBe(false);
    expect(deferred.created).toBe(false);
    expect(await listStamps(MEMBER)).toHaveLength(0);
  });

  it("a plan with no end time can never be stamped", async () => {
    const plan = seedPlan(null);
    const r = await decideStampForPlan(MEMBER, plan.id, "earned", NOW);
    expect(r.stamp).toBeNull();
    expect(r.reason_fa).toContain("تمام نشده");
  });

  it("an unknown plan is rejected (not found)", async () => {
    await expect(
      decideStampForPlan(MEMBER, "00000000-0000-4000-8000-0000000000ff", "earned", NOW),
    ).rejects.toThrow(/پیدا نشد/);
  });

  it("privacy: a stamp is only listed for its owner", async () => {
    const plan = seedPlan(new Date(NOW - HOUR).toISOString());
    await decideStampForPlan(MEMBER, plan.id, "earned", NOW);
    expect(await listStamps(MEMBER)).toHaveLength(1);
    expect(await listStamps(HOST)).toHaveLength(0);
  });
});
