import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { devResetMagazineStore } from "../magazine/dev-store";
import { createMemory, listMyMemories } from "../magazine/memory.usecase";
import { devCreatePlan } from "../plan/dev-store";
import { devResetClaimStore, devListClaimsForUser } from "./claim.dev-store";
import {
  decideExperienceClaim,
  getActiveClaim,
  getClaimStats,
  listClaimableExperiences,
  revokeExperienceClaim,
} from "./claim.usecase";
import { devListStamps, devResetPassportStore } from "./dev-store";

/**
 * PS05 — «پاسخم را اصلاح کنم».
 *
 * Deferred is recoverable, skipped creates no stamp, earned is idempotent,
 * revoke removes the stamp and recomputes stats while the independent memory
 * stays untouched.
 */

const USER = "00000000-0000-4000-8000-0000000000aa";
const OTHER = "00000000-0000-4000-8000-0000000000cc";
const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 7, 10, 0, 0);

function seedPlan(endsAt: string | null) {
  return devCreatePlan({
    hostId: OTHER,
    title: "پلن تست",
    description: "توضیح",
    world: "موسیقی",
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

describe("experience claim (PS05)", () => {
  beforeEach(() => {
    process.env.NODE_ENV = "test";
    process.env.AUTH_DEV_MODE = "1";
    devResetPassportStore();
    devResetClaimStore();
    devResetMagazineStore();
    const g = globalThis as unknown as { __planchieDevPlanStore?: unknown };
    delete g.__planchieDevPlanStore;
  });

  afterEach(() => {
    delete process.env.AUTH_DEV_MODE;
    devResetPassportStore();
    devResetClaimStore();
    devResetMagazineStore();
  });

  it("deferred is recoverable: stored as deferred, no stamp, prompt shows again", async () => {
    const plan = seedPlan(new Date(NOW - HOUR).toISOString());
    const r = await decideExperienceClaim({
      userId: USER,
      planId: plan.id,
      decision: "deferred",
      now: NOW,
    });
    expect(r.stamp).toBeNull();
    expect(r.created).toBe(false);
    expect(r.claim?.status).toBe("deferred");
    expect(devListStamps(USER)).toHaveLength(0);

    // Next load: the active claim is still deferred → the prompt is shown again.
    const active = await getActiveClaim(USER, plan.id);
    expect(active?.status).toBe("deferred");

    // The member can still answer later.
    const earned = await decideExperienceClaim({
      userId: USER,
      planId: plan.id,
      decision: "earned",
      now: NOW + HOUR,
    });
    expect(earned.stamp).not.toBeNull();
    expect(earned.created).toBe(true);
    expect(earned.claim?.status).toBe("earned");
  });

  it("skipped («نرفتم») creates no stamp", async () => {
    const plan = seedPlan(new Date(NOW - HOUR).toISOString());
    const r = await decideExperienceClaim({
      userId: USER,
      planId: plan.id,
      decision: "skipped",
      now: NOW,
    });
    expect(r.stamp).toBeNull();
    expect(r.claim?.status).toBe("skipped");
    expect(devListStamps(USER)).toHaveLength(0);
    expect(r.stats.stamps).toBe(0);
  });

  it("earned is idempotent: two clicks / two devices return the same stamp", async () => {
    const plan = seedPlan(new Date(NOW - HOUR).toISOString());
    const [a, b] = await Promise.all([
      decideExperienceClaim({ userId: USER, planId: plan.id, decision: "earned", now: NOW }),
      decideExperienceClaim({ userId: USER, planId: plan.id, decision: "earned", now: NOW }),
    ]);
    expect(a.stamp).not.toBeNull();
    expect(b.stamp).not.toBeNull();
    expect(a.stamp?.earnedAt).toBe(b.stamp?.earnedAt);
    expect([a.created, b.created].filter(Boolean)).toHaveLength(1);
    expect(devListStamps(USER)).toHaveLength(1);
    expect(devListClaimsForUser(USER).filter((c) => c.status === "earned")).toHaveLength(1);
  });

  it("rejects earned before the experience has ended (server clock)", async () => {
    const plan = seedPlan(new Date(NOW + HOUR).toISOString());
    const r = await decideExperienceClaim({
      userId: USER,
      planId: plan.id,
      decision: "earned",
      now: NOW,
    });
    expect(r.stamp).toBeNull();
    expect(r.created).toBe(false);
    expect(r.reason_fa).toBe("این تجربه هنوز تمام نشده است");
    expect(devListStamps(USER)).toHaveLength(0);
  });

  it("rejects unknown plan and malformed ids", async () => {
    await expect(
      decideExperienceClaim({
        userId: USER,
        planId: "00000000-0000-4000-8000-0000000000ff",
        decision: "earned",
        now: NOW,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    await expect(
      decideExperienceClaim({ userId: USER, planId: "", decision: "earned", now: NOW }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });

    await expect(
      decideExperienceClaim({
        userId: USER,
        planId: "p1",
        occurrenceId: "   ",
        decision: "earned",
        now: NOW,
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });

  it("revoke removes the stamp, recomputes stats, and keeps the independent memory", async () => {
    const plan = seedPlan(new Date(NOW - HOUR).toISOString());

    // The member wrote a memory for this experience (independent of the stamp).
    const memory = await createMemory(
      { title: "خاطرهٔ شب موسیقی", body: "یک شب خوب بود", planId: plan.id },
      { userId: USER, permissions: [] },
    );

    const earned = await decideExperienceClaim({
      userId: USER,
      planId: plan.id,
      decision: "earned",
      now: NOW,
    });
    expect(earned.stats.stamps).toBe(1);
    expect(earned.stats.earned).toBe(1);

    const revoked = await revokeExperienceClaim({ userId: USER, planId: plan.id, now: NOW + HOUR });
    expect(revoked.stamp).toBeNull();
    expect(revoked.stats.stamps).toBe(0);
    expect(revoked.stats.earned).toBe(0);
    expect(revoked.stats.revoked).toBe(1);
    expect(devListStamps(USER)).toHaveLength(0);
    expect(await getActiveClaim(USER, plan.id)).toBeNull();

    // The memory is untouched by the revocation.
    const memories = await listMyMemories(USER);
    expect(memories.map((m) => m.id)).toContain(memory.id);
    expect(memories.find((m) => m.id === memory.id)?.title).toBe("خاطرهٔ شب موسیقی");
  });

  it("revoke without an earned stamp is rejected", async () => {
    const plan = seedPlan(new Date(NOW - HOUR).toISOString());
    await expect(
      revokeExperienceClaim({ userId: USER, planId: plan.id, now: NOW }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });

  it("after revoke the member can answer again (slot freed)", async () => {
    const plan = seedPlan(new Date(NOW - HOUR).toISOString());
    await decideExperienceClaim({ userId: USER, planId: plan.id, decision: "earned", now: NOW });
    await revokeExperienceClaim({ userId: USER, planId: plan.id, now: NOW + HOUR });

    const again = await decideExperienceClaim({
      userId: USER,
      planId: plan.id,
      decision: "earned",
      now: NOW + 2 * HOUR,
    });
    expect(again.created).toBe(true);
    expect(again.stats.stamps).toBe(1);
    expect(again.stats.revoked).toBe(1);
  });

  it("skipped after earned removes the stamp (answer correction)", async () => {
    const plan = seedPlan(new Date(NOW - HOUR).toISOString());
    await decideExperienceClaim({ userId: USER, planId: plan.id, decision: "earned", now: NOW });
    expect(devListStamps(USER)).toHaveLength(1);

    const skipped = await decideExperienceClaim({
      userId: USER,
      planId: plan.id,
      decision: "skipped",
      now: NOW + HOUR,
    });
    expect(skipped.stamp).toBeNull();
    expect(skipped.stats.stamps).toBe(0);
    expect(devListStamps(USER)).toHaveLength(0);
  });

  it("listClaimableExperiences returns only ended plans the member hosts or stamped", async () => {
    const ended = devCreatePlan({
      hostId: USER,
      title: "پلن خودم",
      description: "توضیح",
      world: "موسیقی",
      deliveryMode: "onsite",
      visibility: "public",
      priceModel: "free",
      joinPolicy: "open",
      hostModel: "individual",
      status: "published",
      capacity: 10,
      endsAt: new Date(NOW - HOUR).toISOString(),
    });
    const future = devCreatePlan({
      hostId: USER,
      title: "پلن آینده",
      description: "توضیح",
      world: "موسیقی",
      deliveryMode: "onsite",
      visibility: "public",
      priceModel: "free",
      joinPolicy: "open",
      hostModel: "individual",
      status: "published",
      capacity: 10,
      endsAt: new Date(NOW + HOUR).toISOString(),
    });
    const otherHosted = devCreatePlan({
      hostId: OTHER,
      title: "پلن دیگری",
      description: "توضیح",
      world: "هنر",
      deliveryMode: "onsite",
      visibility: "public",
      priceModel: "free",
      joinPolicy: "open",
      hostModel: "individual",
      status: "published",
      capacity: 10,
      endsAt: new Date(NOW - HOUR).toISOString(),
    });

    const list = await listClaimableExperiences(USER, NOW);
    const ids = list.map((c) => c.planId);
    expect(ids).toContain(ended.id);
    expect(ids).not.toContain(future.id);
    expect(ids).not.toContain(otherHosted.id);

    // Deferred stays visible (recoverable) with its claim status.
    await decideExperienceClaim({ userId: USER, planId: ended.id, decision: "deferred", now: NOW });
    const after = await listClaimableExperiences(USER, NOW);
    expect(after.find((c) => c.planId === ended.id)?.claim?.status).toBe("deferred");
    expect(after.find((c) => c.planId === ended.id)?.hasStamp).toBe(false);
  });

  it("stats are owner-scoped: another user's claims never leak", async () => {
    const plan = seedPlan(new Date(NOW - HOUR).toISOString());
    await decideExperienceClaim({ userId: USER, planId: plan.id, decision: "earned", now: NOW });
    const otherStats = await getClaimStats(OTHER);
    expect(otherStats.stamps).toBe(0);
    expect(otherStats.earned).toBe(0);
    expect(await getActiveClaim(OTHER, plan.id)).toBeNull();
  });
});
