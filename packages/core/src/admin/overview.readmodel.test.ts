import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { devCreateUser, devDeleteUser, devResetUserStore, devSetUserStatus } from "../auth/dev-store";
import { devCreatePlan, devListAllPlans, devResetPlanStore } from "../plan/dev-store";
import { buildOverviewSnapshot } from "./overview.readmodel";

/**
 * Overview readmodel — indicator definitions must agree with the tables.
 *
 * The dashboard KPI cards and the /users and /plans tables read the same
 * stores. A KPI that counts a subset (e.g. only active users, or only six of
 * the eleven plan statuses) silently disagrees with the table total, which the
 * admin directive forbids («تعریف شاخص و جمع جدول باید سازگار باشند»).
 */

const ENV_KEYS = ["NODE_ENV", "AUTH_DEV_MODE"] as const;
let saved: Record<string, string | undefined> = {};

beforeEach(() => {
  saved = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
  devResetUserStore();
  devResetPlanStore();
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
});

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

function plan(status: string, title: string) {
  return devCreatePlan({
    hostId: "h1",
    title,
    description: null,
    world: "food",
    deliveryMode: "onsite",
    visibility: "public",
    priceModel: "free",
    joinPolicy: "open",
    hostModel: "individual",
    status,
    capacity: null,
  });
}

describe("overview KPI definitions agree with the tables", () => {
  it("plans KPI counts every non-deleted plan across all 11 statuses", () => {
    for (const status of [
      "draft",
      "pending_review",
      "needs_revision",
      "approved",
      "published",
      "rejected",
      "full",
      "in_progress",
      "completed",
      "cancelled",
      "archived",
    ]) {
      plan(status, `plan-${status}`);
    }
    const snap = buildOverviewSnapshot(new Date("2026-12-29T12:00:00Z"));
    // The /plans table reads devListAllPlans(); the KPI must equal its length.
    expect(snap.kpis.plans).toBe(devListAllPlans().length);
    expect(snap.kpis.plans).toBe(11);
  });

  it("users KPI total counts every account, not only active ones", () => {
    const a = devCreateUser({ identifierHash: "h-a", isEmail: false, displayName: "الف" });
    const b = devCreateUser({ identifierHash: "h-b", isEmail: false, displayName: "ب" });
    const c = devCreateUser({ identifierHash: "h-c", isEmail: false, displayName: "پ" });
    devSetUserStatus(b.id, "suspended");
    devDeleteUser(c.id);
    const snap = buildOverviewSnapshot(new Date("2026-12-29T12:00:00Z"));
    expect(snap.kpis.usersTotal).toBe(3);
    expect(snap.kpis.usersActive).toBe(1);
    expect(snap.kpis.usersSuspended).toBe(1);
    expect(snap.kpis.usersDeleted).toBe(1);
    // The legacy `users` field stays the active count for existing callers.
    expect(snap.kpis.users).toBe(1);
    expect(a.id).toBeTruthy();
  });

  it("pendingReviewPlans equals the pending_review bucket in planStatus", () => {
    plan("pending_review", "p1");
    plan("pending_review", "p2");
    plan("draft", "d1");
    const snap = buildOverviewSnapshot(new Date("2026-12-29T12:00:00Z"));
    const bucket = snap.planStatus.find((s) => s.key === "pending_review")?.count ?? 0;
    expect(snap.kpis.pendingReviewPlans).toBe(2);
    expect(snap.kpis.pendingReviewPlans).toBe(bucket);
  });

  it("returns an all-zero snapshot with devMode false when dev mode is off", () => {
    process.env.AUTH_DEV_MODE = "0";
    const snap = buildOverviewSnapshot(new Date("2026-12-29T12:00:00Z"));
    expect(snap.devMode).toBe(false);
    expect(snap.kpis.usersTotal).toBe(0);
    expect(snap.kpis.plans).toBe(0);
  });
});
