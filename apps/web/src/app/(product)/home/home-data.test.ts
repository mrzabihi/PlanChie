import { describe, expect, it } from "vitest";
import {
  HOME_SLIDES,
  computeDayPanel,
  nextPlanFor,
  recommendations,
  surpriseCandidates,
} from "./home-data";

describe("HOME_SLIDES", () => {
  it("ships the eight brand slides with real, paired art paths", () => {
    expect(HOME_SLIDES).toHaveLength(8);
    for (const s of HOME_SLIDES) {
      expect(s.title.length).toBeGreaterThan(0);
      expect(s.lead.length).toBeGreaterThan(0);
      expect(s.cta.length).toBeGreaterThan(0);
      expect(s.href).toMatch(/^\//);
      expect(s.desktop).toMatch(/^\/brand\/hero\/.+\.webp$/);
      expect(s.mobile).toMatch(/^\/brand\/hero\/.+\.webp$/);
      expect(s.desktop.endsWith("-1536.webp")).toBe(true);
      expect(s.mobile.endsWith("-768.webp")).toBe(true);
      expect(s.alt.length).toBeGreaterThan(0);
    }
  });
});

describe("computeDayPanel", () => {
  // 2026-12-07T12:00Z → 15:30 in Tehran, Monday 16 Azar 1405.
  const now = Date.UTC(2026, 11, 7, 12, 0, 0);

  it("computes the Tehran Jalali date and Persian clock", () => {
    const p = computeDayPanel(now, 4);
    expect(p.weekday).toBe("دوشنبه");
    expect(p.day).toBe("۱۶");
    expect(p.month).toBe("آذر");
    expect(p.year).toBe("۱۴۰۵");
    expect(p.time).toMatch(/^[۰-۹]{2}:[۰-۹]{2}$/);
    expect(p.liveCount).toBe(4);
    expect(p.dateLong).toContain("دوشنبه");
    expect(p.dateLong).toContain("۱۴۰۵");
  });

  it("is deterministic for the same timestamp", () => {
    expect(computeDayPanel(now, 2)).toEqual(computeDayPanel(now, 2));
  });
});

describe("nextPlanFor", () => {
  it("returns null for a guest (no signed-in user)", () => {
    expect(nextPlanFor(null)).toBeNull();
  });
});

describe("recommendations", () => {
  it("returns at most three unique picks", () => {
    const recs = recommendations(Date.now());
    expect(recs.length).toBeLessThanOrEqual(3);
    expect(new Set(recs.map((r) => r.id)).size).toBe(recs.length);
  });
});

describe("surpriseCandidates", () => {
  it("always yields the three time tiers in order", () => {
    const tiers = surpriseCandidates(Date.now());
    expect(tiers.map((t) => t.id)).toEqual(["now", "tonight", "week"]);
    expect(tiers.every((t) => t.label.length > 0)).toBe(true);
  });
});
