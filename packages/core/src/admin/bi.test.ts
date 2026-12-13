import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { devResetUserStore } from "../auth/dev-store";
import { devCreatePlan, devResetPlanStore } from "../plan/dev-store";
import { devInsertCheckIn, devResetTickets } from "../check-in/dev-store";
import { devResetPassportStore } from "../passport/dev-store";
import { devResetRatings } from "../reputation/dev-store";
import { buildBiSnapshot, normalizeBiDays } from "./bi.readmodel";

/**
 * Admin BI readmodel (task #28): daily bucketing, period-over-period deltas,
 * the North Star, and the honest money/pipeline states. Runs on the dev path.
 */

const SECRET_KEYS = ["NODE_ENV", "AUTH_DEV_MODE"] as const;
let saved: Record<string, string | undefined> = {};

beforeEach(() => {
  saved = Object.fromEntries(SECRET_KEYS.map((k) => [k, process.env[k]]));
  devResetUserStore();
  devResetPlanStore();
  devResetTickets();
  devResetPassportStore();
  devResetRatings();
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
});

afterEach(() => {
  for (const k of SECRET_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

/** Insert a check-in at an explicit timestamp (ms). */
function checkInAt(ms: number, n: number) {
  devInsertCheckIn({
    id: `ci-${n}`,
    ticketId: `t-${n}`,
    userId: `u-${n}`,
    occurrenceId: null,
    method: "qr",
    checkedInBy: null,
    checkedInAt: ms,
  });
}

describe("normalizeBiDays", () => {
  it("defaults to 30 for missing/invalid input", () => {
    expect(normalizeBiDays(undefined)).toBe(30);
    expect(normalizeBiDays(NaN)).toBe(30);
  });
  it("clamps to the supported set", () => {
    expect(normalizeBiDays(1)).toBe(7);
    expect(normalizeBiDays(7)).toBe(7);
    expect(normalizeBiDays(14)).toBe(30);
    expect(normalizeBiDays(30)).toBe(30);
    expect(normalizeBiDays(365)).toBe(90);
  });
});

describe("buildBiSnapshot — series shape", () => {
  it("returns exactly `days` buckets, oldest → newest, ending today", () => {
    const now = new Date("2026-12-13T12:00:00Z");
    const snap = buildBiSnapshot(7, now);
    expect(snap.series).toHaveLength(7);
    expect(snap.series[snap.series.length - 1]!.date).toBe("2026-12-13");
    expect(snap.series[0]!.date).toBe("2026-12-07");
    expect(snap.range).toEqual({ days: 7, from: "2026-12-07", to: "2026-12-13" });
  });

  it("buckets a check-in into its UTC day", () => {
    const now = new Date("2026-12-13T12:00:00Z");
    // Today and yesterday, both inside a 7-day window.
    checkInAt(Date.parse("2026-12-13T09:00:00Z"), 1);
    checkInAt(Date.parse("2026-12-12T09:00:00Z"), 2);
    const snap = buildBiSnapshot(7, now);
    const today = snap.series.find((p) => p.date === "2026-12-13")!;
    const yesterday = snap.series.find((p) => p.date === "2026-12-12")!;
    expect(today.checkIns).toBe(1);
    expect(yesterday.checkIns).toBe(1);
    expect(snap.totals.checkIns).toBe(2);
  });

  it("excludes events older than the window from totals", () => {
    const now = new Date("2026-12-13T12:00:00Z");
    checkInAt(Date.parse("2026-12-13T09:00:00Z"), 1); // in window
    checkInAt(Date.parse("2026-11-01T09:00:00Z"), 2); // far past
    const snap = buildBiSnapshot(7, now);
    expect(snap.totals.checkIns).toBe(1);
  });
});

describe("buildBiSnapshot — deltas", () => {
  it("computes a period-over-period percentage", () => {
    const now = new Date("2026-12-13T12:00:00Z");
    // Current 7-day window: 2026-12-07..13. Previous: 2026-11-30..12-06.
    checkInAt(Date.parse("2026-12-10T09:00:00Z"), 1); // current
    checkInAt(Date.parse("2026-12-11T09:00:00Z"), 2); // current
    checkInAt(Date.parse("2026-12-02T09:00:00Z"), 3); // previous
    const snap = buildBiSnapshot(7, now);
    expect(snap.deltas.checkIns.current).toBe(2);
    expect(snap.deltas.checkIns.previous).toBe(1);
    expect(snap.deltas.checkIns.pct).toBe(100);
  });

  it("reports pct null when the previous period was zero", () => {
    const now = new Date("2026-12-13T12:00:00Z");
    checkInAt(Date.parse("2026-12-10T09:00:00Z"), 1);
    const snap = buildBiSnapshot(7, now);
    expect(snap.deltas.checkIns.previous).toBe(0);
    expect(snap.deltas.checkIns.pct).toBeNull();
  });

  it("reports pct 0 when both periods are zero", () => {
    const now = new Date("2026-12-13T12:00:00Z");
    const snap = buildBiSnapshot(7, now);
    expect(snap.deltas.checkIns.pct).toBe(0);
  });
});

describe("buildBiSnapshot — North Star", () => {
  it("counts only check-ins in the trailing 7 days", () => {
    const now = new Date("2026-12-13T12:00:00Z");
    checkInAt(Date.parse("2026-12-13T09:00:00Z"), 1); // today
    checkInAt(Date.parse("2026-12-08T09:00:00Z"), 2); // 5 days ago
    checkInAt(Date.parse("2026-12-01T09:00:00Z"), 3); // 12 days ago — outside
    const snap = buildBiSnapshot(30, now);
    expect(snap.northStar.value).toBe(2);
    expect(snap.northStar.windowDays).toBe(7);
  });
});

describe("buildBiSnapshot — pipeline + money", () => {
  it("groups plans into pipeline stages", () => {
    const now = new Date("2026-12-13T12:00:00Z");
    devCreatePlan({ hostId: "h1", title: "draft", description: null, world: "food", deliveryMode: "onsite", visibility: "public", priceModel: "free", joinPolicy: "open", hostModel: "individual", status: "draft", capacity: null });
    devCreatePlan({ hostId: "h1", title: "pending", description: null, world: "food", deliveryMode: "onsite", visibility: "public", priceModel: "free", joinPolicy: "open", hostModel: "individual", status: "pending_review", capacity: null });
    devCreatePlan({ hostId: "h1", title: "published", description: null, world: "food", deliveryMode: "onsite", visibility: "public", priceModel: "free", joinPolicy: "open", hostModel: "individual", status: "published", capacity: null });
    const snap = buildBiSnapshot(30, now);
    const byKey = Object.fromEntries(snap.pipeline.map((s) => [s.key, s.count]));
    expect(byKey.draft).toBe(1);
    expect(byKey.pending).toBe(1);
    expect(byKey.published).toBe(1);
  });

  it("marks money as not instrumented with a reason", () => {
    const snap = buildBiSnapshot(30, new Date("2026-12-13T12:00:00Z"));
    expect(snap.money.instrumented).toBe(false);
    expect(typeof snap.money.reason).toBe("string");
  });
});

describe("buildBiSnapshot — dev mode off", () => {
  it("returns an all-zero snapshot when dev mode is off", () => {
    process.env.AUTH_DEV_MODE = "0";
    const snap = buildBiSnapshot(7, new Date("2026-12-13T12:00:00Z"));
    expect(snap.devMode).toBe(false);
    expect(snap.series).toHaveLength(7);
    expect(snap.totals.checkIns).toBe(0);
    expect(snap.northStar.value).toBe(0);
    expect(snap.pipeline).toEqual([]);
  });
});
