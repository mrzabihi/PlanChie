import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { devResetPassportStore, devListStamps } from "../passport/dev-store";
import { devCreatePlan, devGetPlan } from "./dev-store";
import {
  devListMembershipsForPlan,
  devResetMembershipStore,
} from "./membership.dev-store";
import { confirmDualRoleParticipation } from "./dual-role.usecase";

/**
 * PS04 — dual-role participation (host + participant on the same plan).
 *
 * Two devices / two clicks must produce: one stamp id, one seat-counter bump,
 * both roles recorded, and no financial effect on replay.
 */

const HOST = "00000000-0000-4000-8000-0000000000aa";
const OTHER = "00000000-0000-4000-8000-0000000000cc";
const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 7, 10, 0, 0);

function seedPlan(endsAt: string | null, capacity: number | null = 10) {
  return devCreatePlan({
    hostId: HOST,
    title: "پلن تست",
    description: "توضیح",
    world: "موسیقی",
    deliveryMode: "onsite",
    visibility: "public",
    priceModel: "free",
    joinPolicy: "open",
    hostModel: "individual",
    status: "published",
    capacity,
    endsAt,
  });
}

describe("dual-role participation (PS04)", () => {
  beforeEach(() => {
    process.env.NODE_ENV = "test";
    process.env.AUTH_DEV_MODE = "1";
    devResetPassportStore();
    devResetMembershipStore();
    const g = globalThis as unknown as { __planchieDevPlanStore?: unknown };
    delete g.__planchieDevPlanStore;
  });

  afterEach(() => {
    delete process.env.AUTH_DEV_MODE;
    devResetPassportStore();
    devResetMembershipStore();
  });

  it("records both roles and one stamp after the experience ends", async () => {
    const plan = seedPlan(new Date(NOW - HOUR).toISOString());
    const r = await confirmDualRoleParticipation({ userId: HOST, planId: plan.id, now: NOW });

    expect(r.created).toBe(true);
    expect(r.roles).toEqual(["host", "participant"]);
    expect(r.seatsTaken).toBe(1);

    const memberships = devListMembershipsForPlan(plan.id);
    expect(memberships.map((m) => m.role).sort()).toEqual(["host", "participant"]);
    expect(devListStamps(HOST)).toHaveLength(1);
    expect(devGetPlan(plan.id)?.seatsTaken).toBe(1);
  });

  it("rejects before the experience has ended (server clock)", async () => {
    const plan = seedPlan(new Date(NOW + HOUR).toISOString());
    await expect(
      confirmDualRoleParticipation({ userId: HOST, planId: plan.id, now: NOW }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
    expect(devListMembershipsForPlan(plan.id)).toHaveLength(0);
    expect(devListStamps(HOST)).toHaveLength(0);
    expect(devGetPlan(plan.id)?.seatsTaken).toBe(0);
  });

  it("rejects a non-host caller", async () => {
    const plan = seedPlan(new Date(NOW - HOUR).toISOString());
    await expect(
      confirmDualRoleParticipation({ userId: OTHER, planId: plan.id, now: NOW }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(devListMembershipsForPlan(plan.id)).toHaveLength(0);
  });

  it("rejects an unknown plan", async () => {
    await expect(
      confirmDualRoleParticipation({
        userId: HOST,
        planId: "00000000-0000-4000-8000-0000000000ff",
        now: NOW,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("two concurrent requests → one stamp, one seat bump, both roles", async () => {
    const plan = seedPlan(new Date(NOW - HOUR).toISOString());
    const [a, b] = await Promise.all([
      confirmDualRoleParticipation({ userId: HOST, planId: plan.id, now: NOW }),
      confirmDualRoleParticipation({ userId: HOST, planId: plan.id, now: NOW }),
    ]);

    expect([a.created, b.created].filter(Boolean)).toHaveLength(1);
    expect(a.stamp).toEqual(b.stamp);
    expect(devListStamps(HOST)).toHaveLength(1);
    expect(devGetPlan(plan.id)?.seatsTaken).toBe(1);
    expect(devListMembershipsForPlan(plan.id)).toHaveLength(2);
  });

  it("a replay returns the same stamp and does not bump the counter again", async () => {
    const plan = seedPlan(new Date(NOW - HOUR).toISOString());
    const first = await confirmDualRoleParticipation({ userId: HOST, planId: plan.id, now: NOW });
    const second = await confirmDualRoleParticipation({
      userId: HOST,
      planId: plan.id,
      now: NOW + 1000,
    });

    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.stamp).toEqual(first.stamp);
    expect(second.seatsTaken).toBe(1);
    expect(devGetPlan(plan.id)?.seatsTaken).toBe(1);
    expect(devListStamps(HOST)).toHaveLength(1);
    expect(devListMembershipsForPlan(plan.id)).toHaveLength(2);
  });

  it("refuses when the plan is at capacity", async () => {
    const plan = seedPlan(new Date(NOW - HOUR).toISOString(), 0);
    await expect(
      confirmDualRoleParticipation({ userId: HOST, planId: plan.id, now: NOW }),
    ).rejects.toMatchObject({ code: "CAPACITY_FULL" });
    expect(devGetPlan(plan.id)?.seatsTaken).toBe(0);
    expect(devListStamps(HOST)).toHaveLength(0);
  });

  it("unlimited capacity (null) still bumps the counter once", async () => {
    const plan = seedPlan(new Date(NOW - HOUR).toISOString(), null);
    const r = await confirmDualRoleParticipation({ userId: HOST, planId: plan.id, now: NOW });
    expect(r.created).toBe(true);
    expect(r.seatsTaken).toBe(1);
  });
});
