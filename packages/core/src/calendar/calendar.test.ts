import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDraftPlan, publishPlan, reviewPlan, updateDraftPlan } from "../plan/index";
import { getCalendarMonth } from "./calendar.usecase";
import { toJalali } from "../jalali/jalali";

/**
 * Calendar readmodel tests (dev no-DB path).
 *
 * The calendar must be an honest read of published+public plans grouped by
 * their Tehran start day — no ranking, no fabrication. These tests pin the
 * clock so "live" and the month window are deterministic.
 */

const HOST = "00000000-0000-4000-8000-0000000000cc";

beforeEach(() => {
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
});

afterEach(() => {
  delete process.env.AUTH_DEV_MODE;
});

/** A fixed instant: 2026-12-20 12:00 Tehran (08:30 UTC). */
const NOW = Date.UTC(2026, 11, 20, 8, 30);

/**
 * Drive a plan all the way to `published`:
 *   draft → (public) pending_review → approved → published.
 * A private plan publishes directly (draft → published).
 */
async function publishedPlan(startsAt: string, overrides: Record<string, unknown> = {}) {
  const { id } = await createDraftPlan(
    { title: "تجربهٔ تقویم", deliveryMode: "onsite", ...overrides },
    { userId: HOST },
  );
  await updateDraftPlan(id, { startsAt }, { userId: HOST });
  const first = await publishPlan(id, { userId: HOST });
  if (first.outcome === "pending_review") {
    await reviewPlan(id, "approve", undefined, { userId: HOST, role: "admin" });
    await publishPlan(id, { userId: HOST });
  }
  return id;
}

describe("getCalendarMonth", () => {
  it("groups a published public plan under its Tehran start day", async () => {
    // 2026-12-20T17:00Z = 20:30 Tehran on 2026-12-20 → Jalali 1405-09-29.
    const id = await publishedPlan("2026-12-20T17:00:00.000Z");
    const j = toJalali(2026, 12, 20);
    const result = await getCalendarMonth(j.jy, j.jm, NOW);

    const key = "2026-12-20";
    expect(result.byDay[key]?.some((e) => e.id === id)).toBe(true);
    expect(result.totalEvents).toBeGreaterThanOrEqual(1);
  });

  it("excludes a plan whose start falls outside the requested month", async () => {
    const id = await publishedPlan("2026-12-20T17:00:00.000Z");
    // Ask for the NEXT Jalali month — the December plan must not appear.
    const j = toJalali(2026, 12, 20);
    const nextMonth = j.jm === 12 ? 1 : j.jm + 1;
    const nextYear = j.jm === 12 ? j.jy + 1 : j.jy;
    const result = await getCalendarMonth(nextYear, nextMonth, NOW);

    const allIds = Object.values(result.byDay).flat().map((e) => e.id);
    expect(allIds).not.toContain(id);
  });

  it("never lists a draft or private plan", async () => {
    // Draft (never published) with a start in the target month.
    const { id: draftId } = await createDraftPlan(
      { title: "پیش‌نویس", deliveryMode: "onsite" },
      { userId: HOST },
    );
    await updateDraftPlan(draftId, { startsAt: "2026-12-20T17:00:00.000Z" }, { userId: HOST });

    // Published but private.
    const privateId = await publishedPlan("2026-12-20T18:00:00.000Z", { visibility: "private" });

    const j = toJalali(2026, 12, 20);
    const result = await getCalendarMonth(j.jy, j.jm, NOW);
    const allIds = Object.values(result.byDay).flat().map((e) => e.id);

    expect(allIds).not.toContain(draftId);
    expect(allIds).not.toContain(privateId);
  });

  it("marks an in-progress plan live and a future one not live", async () => {
    const liveId = await publishedPlan("2026-12-20T08:00:00.000Z"); // started, no end
    const futureId = await publishedPlan("2026-12-20T17:00:00.000Z");

    const j = toJalali(2026, 12, 20);
    const result = await getCalendarMonth(j.jy, j.jm, NOW);
    const all = Object.values(result.byDay).flat();

    expect(all.find((e) => e.id === liveId)?.live).toBe(true);
    expect(all.find((e) => e.id === futureId)?.live).toBe(false);
  });

  it("returns an honest empty month with no fabricated events", async () => {
    // A month far in the future with no plans.
    const result = await getCalendarMonth(1410, 1, NOW);
    expect(result.totalEvents).toBe(0);
    expect(Object.keys(result.byDay)).toHaveLength(0);
  });

  it("sorts each day's events by start time", async () => {
    const late = await publishedPlan("2026-12-20T19:00:00.000Z");
    const early = await publishedPlan("2026-12-20T06:00:00.000Z");

    const j = toJalali(2026, 12, 20);
    const result = await getCalendarMonth(j.jy, j.jm, NOW);
    const day = result.byDay["2026-12-20"] ?? [];
    const ids = day.map((e) => e.id);
    expect(ids.indexOf(early)).toBeLessThan(ids.indexOf(late));
  });
});
