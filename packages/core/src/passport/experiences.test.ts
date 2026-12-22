import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { devCreatePlan } from "../plan/dev-store";
import { devInsertMembership, devResetMembershipStore } from "../plan/membership.dev-store";
import { devEarnStamp, devResetPassportStore } from "./dev-store";
import { listPassportExperiences } from "./experiences.usecase";

/**
 * PS06 — «بین مهرهایم تجربهای پیدا کنم».
 *
 * Stable order, no duplicates (recurring events appear once), global totals
 * (never the page length), and filters by role / year / world.
 */

const USER = "00000000-0000-4000-8000-0000000000aa";
const OTHER = "00000000-0000-4000-8000-0000000000cc";
const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 7, 10, 0, 0);

function seedPlan(o: {
  hostId?: string;
  title: string;
  world: string;
  endsAt: string;
  timing?: "moment" | "schedule";
}) {
  return devCreatePlan({
    hostId: o.hostId ?? OTHER,
    title: o.title,
    description: "توضیح",
    world: o.world,
    deliveryMode: "onsite",
    visibility: "public",
    priceModel: "free",
    joinPolicy: "open",
    hostModel: "individual",
    status: "published",
    capacity: 10,
    timing: o.timing ?? "moment",
    endsAt: o.endsAt,
  });
}

describe("passport experiences index (PS06)", () => {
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

  it("dedupes a recurring event: the same plan appears once at its latest occurrence", async () => {
    const plan = seedPlan({
      title: "کلاس تکرارشونده",
      world: "موسیقی",
      endsAt: new Date(NOW - HOUR).toISOString(),
      timing: "schedule",
    });
    // Two stamps for the same plan (two occurrences) → one row.
    devEarnStamp({ userId: USER, planId: plan.id, world: "موسیقی", earnedAt: new Date(NOW - 2 * HOUR).toISOString() });
    devEarnStamp({ userId: USER, planId: plan.id, world: "موسیقی", earnedAt: new Date(NOW - HOUR).toISOString() });

    const page = await listPassportExperiences(USER);
    expect(page.items.filter((i) => i.planId === plan.id)).toHaveLength(1);
    expect(page.items[0]?.recurring).toBe(true);
    expect(page.total).toBe(1);
  });

  it("stable order: newest first, planId tiebreak, same result on repeat", async () => {
    const a = seedPlan({ title: "الف", world: "هنر", endsAt: new Date(NOW - 3 * HOUR).toISOString() });
    const b = seedPlan({ title: "ب", world: "هنر", endsAt: new Date(NOW - HOUR).toISOString() });
    const c = seedPlan({ title: "ج", world: "هنر", endsAt: new Date(NOW - 2 * HOUR).toISOString() });
    for (const p of [a, b, c]) {
      devEarnStamp({ userId: USER, planId: p.id, world: "هنر", earnedAt: new Date(NOW - HOUR).toISOString() });
    }

    const first = await listPassportExperiences(USER);
    const second = await listPassportExperiences(USER);
    expect(first.items.map((i) => i.planId)).toEqual(second.items.map((i) => i.planId));
    // Newest (b) first, then c, then a.
    expect(first.items.map((i) => i.planId)).toEqual([b.id, c.id, a.id]);
  });

  it("total is global across pages, never the current page length", async () => {
    for (let k = 0; k < 8; k += 1) {
      const p = seedPlan({
        title: `تجربه ${k}`,
        world: "کافه",
        endsAt: new Date(NOW - (k + 1) * HOUR).toISOString(),
      });
      devEarnStamp({ userId: USER, planId: p.id, world: "کافه", earnedAt: new Date(NOW - (k + 1) * HOUR).toISOString() });
    }

    const p1 = await listPassportExperiences(USER, { page: 1, pageSize: 3 });
    const p2 = await listPassportExperiences(USER, { page: 2, pageSize: 3 });
    expect(p1.items).toHaveLength(3);
    expect(p2.items).toHaveLength(3);
    expect(p1.total).toBe(8);
    expect(p2.total).toBe(8);
    expect(p1.pageCount).toBe(3);
    // No overlap between pages.
    const ids1 = new Set(p1.items.map((i) => i.planId));
    expect(p2.items.every((i) => !ids1.has(i.planId))).toBe(true);
  });

  it("filters by role, year, and world; facets stay over the unfiltered set", async () => {
    const hosted = seedPlan({
      hostId: USER,
      title: "میزبانی من",
      world: "کتاب",
      endsAt: new Date(NOW - HOUR).toISOString(),
    });
    const attended = seedPlan({
      title: "شرکت من",
      world: "موسیقی",
      endsAt: new Date(NOW - 2 * HOUR).toISOString(),
    });
    devEarnStamp({ userId: USER, planId: attended.id, world: "موسیقی", earnedAt: new Date(NOW - 2 * HOUR).toISOString() });

    const all = await listPassportExperiences(USER);
    expect(all.total).toBe(2);
    expect(all.facets.worlds).toEqual(expect.arrayContaining(["کتاب", "موسیقی"]));

    const hostedOnly = await listPassportExperiences(USER, { role: "hosted" });
    expect(hostedOnly.items.map((i) => i.planId)).toEqual([hosted.id]);
    expect(hostedOnly.total).toBe(1);
    // Facets are still over the unfiltered set.
    expect(hostedOnly.facets.worlds).toEqual(expect.arrayContaining(["کتاب", "موسیقی"]));

    const attendedOnly = await listPassportExperiences(USER, { role: "attended" });
    expect(attendedOnly.items.map((i) => i.planId)).toEqual([attended.id]);

    const byWorld = await listPassportExperiences(USER, { world: "کتاب" });
    expect(byWorld.items.map((i) => i.planId)).toEqual([hosted.id]);

    const year = all.items[0]?.year ?? 0;
    const byYear = await listPassportExperiences(USER, { year });
    expect(byYear.total).toBe(2);
    const otherYear = await listPassportExperiences(USER, { year: year - 1 });
    expect(otherYear.total).toBe(0);
    expect(otherYear.items).toHaveLength(0);
  });

  it("includes active memberships and excludes cancelled ones", async () => {
    const active = seedPlan({ title: "فعال", world: "هنر", endsAt: new Date(NOW - HOUR).toISOString() });
    const cancelled = seedPlan({ title: "لغوشده", world: "هنر", endsAt: new Date(NOW - HOUR).toISOString() });
    devInsertMembership({ planId: active.id, userId: USER, role: "participant", status: "confirmed", source: "open" });
    devInsertMembership({ planId: cancelled.id, userId: USER, role: "participant", status: "cancelled", source: "open" });

    const page = await listPassportExperiences(USER);
    const ids = page.items.map((i) => i.planId);
    expect(ids).toContain(active.id);
    expect(ids).not.toContain(cancelled.id);
  });

  it("is owner-scoped: another user's experiences never leak", async () => {
    const p = seedPlan({ title: "دیگری", world: "هنر", endsAt: new Date(NOW - HOUR).toISOString() });
    devEarnStamp({ userId: OTHER, planId: p.id, world: "هنر", earnedAt: new Date(NOW - HOUR).toISOString() });

    const page = await listPassportExperiences(USER);
    expect(page.total).toBe(0);
    expect(page.items).toHaveLength(0);
  });

  it("clamps page and pageSize to safe bounds", async () => {
    const p = seedPlan({ title: "یک", world: "هنر", endsAt: new Date(NOW - HOUR).toISOString() });
    devEarnStamp({ userId: USER, planId: p.id, world: "هنر", earnedAt: new Date(NOW - HOUR).toISOString() });

    const huge = await listPassportExperiences(USER, { page: 999, pageSize: 999 });
    expect(huge.page).toBe(1);
    expect(huge.pageSize).toBe(24);
    expect(huge.items).toHaveLength(1);

    const zero = await listPassportExperiences(USER, { page: 0, pageSize: 0 });
    expect(zero.page).toBe(1);
    expect(zero.pageSize).toBe(1);
  });
});
