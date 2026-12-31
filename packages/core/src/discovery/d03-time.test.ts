import { describe, expect, it } from "vitest";
import {
  bucketFor,
  filterAndRank,
  isInWeekend,
  isLive,
  sessionOverlaps,
  weekendWindowInTz,
} from "./readmodel";
import { parseDiscoveryFilters } from "./query";
import { dayKeyInTz, weekdayInTz } from "./time";
import type { DiscoveryPlan } from "./types";

/**
 * D03 — real-time contract, pinned to the directive's reference clock:
 * Wednesday 2026-12-23 17:00 Tehran (13:30Z).
 */
const NOW = Date.parse("2026-12-23T13:30:00.000Z");
const HOUR = 3600_000;
const MIN = 60_000;

function mkPlan(over: Partial<DiscoveryPlan> = {}): DiscoveryPlan {
  return {
    id: "p1",
    title: "پلن تستی",
    summary: null,
    world: "فرهنگ",
    deliveryMode: "onsite",
    priceModel: "free",
    capacity: 10,
    seatsTaken: 0,
    startsAt: null,
    endsAt: null,
    venue: { venueName: null, addressBand: null, city: null, lat: null, lng: null },
    live: false,
    demo: true,
    source: "planchie-demo",
    checkedAt: new Date(NOW).toISOString(),
    confidence: 0.3,
    artChoice: null,
    ...over,
  };
}

/** Tehran wall-clock instant on 2026-12-23 (UTC+3:30). */
function tehran(hour: number, minute = 0, dayOffset = 0): string {
  const dayStart = Date.parse("2026-12-22T20:30:00.000Z"); // 2026-12-23 00:00 Tehran
  return new Date(dayStart + dayOffset * 86_400_000 + hour * HOUR + minute * MIN).toISOString();
}

describe("D03 — reference clock is Wednesday 2026-12-23 17:00 Tehran", () => {
  it("pins the weekday and local hour", () => {
    expect(weekdayInTz(NOW, "Asia/Tehran")).toBe(3); // Wednesday
    expect(dayKeyInTz(NOW, "Asia/Tehran")).toBe("2026-12-23");
  });
});

describe("D03 — weekend window (current or next Thursday+Friday)", () => {
  it("from Wednesday the weekend is the upcoming Thursday+Friday", () => {
    const w = weekendWindowInTz(NOW, "Asia/Tehran");
    expect(dayKeyInTz(w.start, "Asia/Tehran")).toBe("2026-12-24"); // Thursday
    expect(dayKeyInTz(w.end - 1, "Asia/Tehran")).toBe("2026-12-25"); // Friday
    expect(w.end - w.start).toBe(2 * 86_400_000);
  });

  it("on Thursday the current weekend starts today; on Friday it started yesterday", () => {
    const thu = Date.parse("2026-12-24T10:00:00.000Z"); // Thu 13:30 Tehran
    const fri = Date.parse("2026-12-25T10:00:00.000Z"); // Fri 13:30 Tehran
    expect(dayKeyInTz(weekendWindowInTz(thu, "Asia/Tehran").start, "Asia/Tehran")).toBe("2026-12-24");
    expect(dayKeyInTz(weekendWindowInTz(fri, "Asia/Tehran").start, "Asia/Tehran")).toBe("2026-12-24");
  });

  it("isInWeekend matches Thursday/Friday sessions only", () => {
    const thu = mkPlan({ startsAt: tehran(19, 0, 1) });
    const fri = mkPlan({ startsAt: tehran(19, 0, 2) });
    const sat = mkPlan({ startsAt: tehran(19, 0, 3) });
    expect(isInWeekend(thu, NOW)).toBe(true);
    expect(isInWeekend(fri, NOW)).toBe(true);
    expect(isInWeekend(sat, NOW)).toBe(false);
  });

  it("`when=weekend` is a hard filter and is parsed from the query string", () => {
    const thu = mkPlan({ id: "thu", startsAt: tehran(19, 0, 1) });
    const sat = mkPlan({ id: "sat", startsAt: tehran(19, 0, 3) });
    expect(filterAndRank([thu, sat], { when: "weekend" }, NOW).map((p) => p.id)).toEqual(["thu"]);
    expect(parseDiscoveryFilters(new URLSearchParams("when=weekend")).when).toBe("weekend");
  });
});

describe("D03: half-open intervals and «الان»", () => {
  it("sessionOverlaps uses start < windowEnd && end > windowStart", () => {
    const s = mkPlan({ startsAt: tehran(18), endsAt: tehran(19) });
    // [18:00, 19:00) overlaps [17:00, 18:00)? No — touching edges do not overlap.
    expect(sessionOverlaps(s, Date.parse(tehran(17)), Date.parse(tehran(18)))).toBe(false);
    // Overlaps [18:00, 19:00) and [18:30, 20:00).
    expect(sessionOverlaps(s, Date.parse(tehran(18)), Date.parse(tehran(19)))).toBe(true);
    expect(sessionOverlaps(s, Date.parse(tehran(18, 30)), Date.parse(tehran(20)))).toBe(true);
    // Does not overlap [19:00, 20:00) — end is exclusive.
    expect(sessionOverlaps(s, Date.parse(tehran(19)), Date.parse(tehran(20)))).toBe(false);
  });

  it("«الان» is start ≤ now < end", () => {
    const atStart = mkPlan({ startsAt: tehran(17), endsAt: tehran(18) });
    const atEnd = mkPlan({ startsAt: tehran(16), endsAt: tehran(17) });
    expect(isLive(atStart, NOW)).toBe(true);
    expect(isLive(atEnd, NOW)).toBe(false);
    expect(bucketFor(atStart, NOW)).toBe("now");
  });

  it("today includes the remainder of today and in-progress programs", () => {
    const inProgress = mkPlan({ id: "live", startsAt: tehran(16, 30), endsAt: tehran(18) });
    const laterToday = mkPlan({ id: "later", startsAt: tehran(20), endsAt: tehran(21) });
    const tomorrow = mkPlan({ id: "tomorrow", startsAt: tehran(20, 0, 1), endsAt: tehran(21, 0, 1) });
    const out = filterAndRank([inProgress, laterToday, tomorrow], { date: "2026-12-23" }, NOW);
    expect(out.map((p) => p.id).sort()).toEqual(["later", "live"]);
  });

  it("a plan without a valid end is not shown in «الان» unless the documented 3h rule applies", () => {
    // Documented legacy rule: an end-less plan is live for 3 hours after start.
    const justStarted = mkPlan({ startsAt: new Date(NOW - 30 * MIN).toISOString() });
    const longAgo = mkPlan({ startsAt: new Date(NOW - 4 * HOUR).toISOString() });
    expect(isLive(justStarted, NOW)).toBe(true);
    expect(isLive(longAgo, NOW)).toBe(false);
  });

  it("from/to is a half-open window filter", () => {
    const a = mkPlan({ id: "a", startsAt: tehran(18), endsAt: tehran(19) });
    const b = mkPlan({ id: "b", startsAt: tehran(20), endsAt: tehran(21) });
    const out = filterAndRank([a, b], { from: tehran(18), to: tehran(19) }, NOW);
    expect(out.map((p) => p.id)).toEqual(["a"]);
  });
});

describe("D03 — unknown price is not free", () => {
  it("excludes an unknown-price plan from freeOnly and price lenses", () => {
    const unknown = mkPlan({ id: "u", priceModel: "free", priceKnown: false });
    const free = mkPlan({ id: "f", priceModel: "free" });
    expect(filterAndRank([unknown, free], { freeOnly: true }, NOW).map((p) => p.id)).toEqual(["f"]);
    expect(filterAndRank([unknown, free], { price: "free" }, NOW).map((p) => p.id)).toEqual(["f"]);
    // Without a price lens the unknown-price plan is still discoverable.
    expect(filterAndRank([unknown, free], {}, NOW)).toHaveLength(2);
  });
});

describe("D02 — scope, kinds, categories, sort, origin, cursor", () => {
  const near = mkPlan({
    id: "near",
    venue: { venueName: "نزدیک", addressBand: null, city: "تهران", lat: 35.7, lng: 51.4 },
  });
  const far = mkPlan({
    id: "far",
    venue: { venueName: "دور", addressBand: null, city: "تبریز", lat: 38.08, lng: 46.29 },
  });

  it("bounds scope is [west, south, east, north] and keeps online delivery", () => {
    const online = mkPlan({ id: "online", deliveryMode: "online" });
    const out = filterAndRank(
      [near, far, online],
      { scope: { kind: "bounds", bbox: [51.2, 35.5, 51.6, 35.9] } },
      NOW,
    );
    expect(out.map((p) => p.id).sort()).toEqual(["near", "online"]);
  });

  it("radius scope filters by metres and keeps online delivery", () => {
    const online = mkPlan({ id: "online", deliveryMode: "online" });
    const out = filterAndRank(
      [near, far, online],
      { scope: { kind: "radius", center: { lat: 35.6892, lng: 51.389 }, radiusM: 25_000 } },
      NOW,
    );
    expect(out.map((p) => p.id).sort()).toEqual(["near", "online"]);
  });

  it("kinds and categoryIds are hard filters", () => {
    const event = mkPlan({ id: "e", kind: "event", world: "فرهنگ" });
    const venue = mkPlan({ id: "v", kind: "venue", world: "کافه" });
    expect(filterAndRank([event, venue], { kinds: ["event"] }, NOW).map((p) => p.id)).toEqual(["e"]);
    expect(filterAndRank([event, venue], { categoryIds: ["کافه"] }, NOW).map((p) => p.id)).toEqual(["v"]);
  });

  it("sort=distance uses the origin and falls back to soonest without one", () => {
    const a = mkPlan({
      id: "a",
      startsAt: new Date(NOW + 5 * HOUR).toISOString(),
      venue: { venueName: null, addressBand: null, city: null, lat: 35.7, lng: 51.4 },
    });
    const b = mkPlan({
      id: "b",
      startsAt: new Date(NOW + HOUR).toISOString(),
      venue: { venueName: null, addressBand: null, city: null, lat: 35.75, lng: 51.45 },
    });
    const origin = { lat: 35.7, lng: 51.4 };
    expect(filterAndRank([b, a], { sort: "distance", origin }, NOW).map((p) => p.id)).toEqual(["a", "b"]);
    // Without an origin, distance sort degrades to the default soonest order.
    expect(filterAndRank([b, a], { sort: "distance" }, NOW).map((p) => p.id)).toEqual(["b", "a"]);
  });

  it("equal-time records tie-break on stable id", () => {
    const z = mkPlan({ id: "z", startsAt: new Date(NOW + HOUR).toISOString() });
    const a = mkPlan({ id: "a", startsAt: new Date(NOW + HOUR).toISOString() });
    expect(filterAndRank([z, a], {}, NOW).map((p) => p.id)).toEqual(["a", "z"]);
  });

  it("parses the new query params with defensive guards", () => {
    const f = parseDiscoveryFilters(
      new URLSearchParams({
        scope: "bounds",
        bbox: "51.2,35.5,51.6,35.9",
        kinds: "event,venue,bogus",
        categoryIds: "فرهنگ, کافه",
        from: "2026-12-23T14:30:00.000Z",
        to: "2026-12-23T16:30:00.000Z",
        sort: "distance",
        originLat: "35.7",
        originLng: "51.4",
        cursor: "abc123",
      }),
    );
    expect(f.scope).toEqual({ kind: "bounds", bbox: [51.2, 35.5, 51.6, 35.9] });
    expect(f.kinds).toEqual(["event", "venue"]);
    expect(f.categoryIds).toEqual(["فرهنگ", "کافه"]);
    expect(f.from).toBe("2026-12-23T14:30:00.000Z");
    expect(f.to).toBe("2026-12-23T16:30:00.000Z");
    expect(f.sort).toBe("distance");
    expect(f.origin).toEqual({ lat: 35.7, lng: 51.4 });
    expect(f.cursor).toBe("abc123");
  });

  it("drops invalid scope, bbox, sort, origin and cursor values", () => {
    expect(parseDiscoveryFilters(new URLSearchParams("scope=bounds&bbox=1,2,3")).scope).toBeUndefined();
    expect(parseDiscoveryFilters(new URLSearchParams("scope=bounds&bbox=51.6,35.5,51.2,35.9")).scope).toBeUndefined();
    expect(parseDiscoveryFilters(new URLSearchParams("scope=radius&lat=35.7&lng=51.4&radiusKm=0")).scope).toBeUndefined();
    expect(parseDiscoveryFilters(new URLSearchParams("sort=random")).sort).toBeUndefined();
    expect(parseDiscoveryFilters(new URLSearchParams("originLat=35.7")).origin).toBeUndefined();
    expect(parseDiscoveryFilters(new URLSearchParams("cursor=   ")).cursor).toBeUndefined();
    expect(parseDiscoveryFilters(new URLSearchParams("from=not-a-date")).from).toBeUndefined();
  });
});
