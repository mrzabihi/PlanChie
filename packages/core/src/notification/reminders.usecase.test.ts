import { beforeEach, describe, expect, it } from "vitest";
import { devCreatePlan, devResetPlanStore } from "../plan/dev-store";
import { devInsertMembership, devResetMembershipStore } from "../plan/membership.dev-store";
import { devResetNotifications, devListNotifications } from "./dev-store";
import { runDueReminders } from "./reminders.usecase";

const HOUR = 60 * 60 * 1000;

function makePlan(startsAt: number, status = "published") {
  return devCreatePlan({
    hostId: "host-1",
    title: "پیاده‌روی صبح جمعه",
    description: null,
    world: "outdoor",
    deliveryMode: "onsite",
    visibility: "public",
    priceModel: "free",
    joinPolicy: "open",
    hostModel: "individual",
    status,
    capacity: null,
    startsAt: new Date(startsAt).toISOString(),
    endsAt: new Date(startsAt + 2 * HOUR).toISOString(),
  });
}

describe("runDueReminders", () => {
  beforeEach(() => {
    process.env.AUTH_DEV_MODE = "1";
    devResetPlanStore();
    devResetMembershipStore();
    devResetNotifications();
  });

  it("queues the 24h reminder for the host and confirmed participants", async () => {
    const now = Date.now();
    const plan = makePlan(now + 23 * HOUR);
    devInsertMembership({
      planId: plan.id,
      userId: "user-1",
      role: "participant",
      status: "confirmed",
      source: "open",
    });

    const result = await runDueReminders(now);
    expect(result.plans).toBe(1);
    expect(result.created).toBe(2); // host + confirmed participant

    const hostNotifs = devListNotifications("host-1");
    expect(hostNotifs).toHaveLength(1);
    expect(hostNotifs[0]?.kind).toBe("plan_reminder");
    expect(hostNotifs[0]?.dedupeKey).toBe(`plan:${plan.id}:24h:host-1`);
    expect(devListNotifications("user-1")).toHaveLength(1);
  });

  it("is idempotent — a second tick creates nothing new", async () => {
    const now = Date.now();
    makePlan(now + 23 * HOUR);

    const first = await runDueReminders(now);
    expect(first.created).toBe(1);
    const second = await runDueReminders(now);
    expect(second.queued).toBe(1);
    expect(second.created).toBe(0);
    expect(devListNotifications("host-1")).toHaveLength(1);
  });

  it("does not remind a cancelled membership or a non-remindable plan", async () => {
    const now = Date.now();
    const plan = makePlan(now + 23 * HOUR);
    devInsertMembership({
      planId: plan.id,
      userId: "user-1",
      role: "participant",
      status: "cancelled",
      source: "open",
    });
    const draft = makePlan(now + 23 * HOUR, "draft");

    const result = await runDueReminders(now);
    expect(result.plans).toBe(1); // only the published plan
    expect(devListNotifications("user-1")).toHaveLength(0);
    expect(devListNotifications("host-1")).toHaveLength(1);
    expect(devListNotifications("host-1")[0]?.dedupeKey).toContain(plan.id);
    expect(devListNotifications("host-1")[0]?.dedupeKey).not.toContain(draft.id);
  });

  it("fires the at-start and ended slots once their time has passed", async () => {
    const now = Date.now();
    const plan = makePlan(now - 30 * 60 * 1000); // started 30 min ago

    const result = await runDueReminders(now);
    // 24h, 3h and start slots are all due; ended is not (endsAt + 1h is future).
    expect(result.created).toBe(3);
    const keys = devListNotifications("host-1").map((n) => n.dedupeKey);
    expect(keys).toContain(`plan:${plan.id}:24h:host-1`);
    expect(keys).toContain(`plan:${plan.id}:3h:host-1`);
    expect(keys).toContain(`plan:${plan.id}:start:host-1`);
    expect(keys).not.toContain(`plan:${plan.id}:ended:host-1`);
  });
});
