import { describe, expect, it } from "vitest";
import {
  TEHRAN_TZ,
  bucketCounts,
  bucketFor,
  filterAndRank,
  haversineKm,
  isLive,
  tehranDay,
  withDistance,
  windowEdges,
} from "./readmodel";
import type { DiscoveryPlan } from "./types";
import { demoWeekPlans } from "./demo-week";
import { WEATHER_DESTINATIONS, weatherCodeFa, weatherDestById } from "./weather-catalog";

// 2026-12-06T12:00:00Z = 15:30 in Tehran. Tehran midnight (Dec 6 local) = Dec 5 20:30Z.
const NOW = Date.parse("2026-12-06T12:00:00.000Z");
const HOUR = 3600_000;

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

describe("haversineKm", () => {
  it("matches the known Tehran–Karaj distance", () => {
    const d = haversineKm(35.6892, 51.389, 35.8400, 50.9391);
    expect(d).toBeGreaterThan(38);
    expect(d).toBeLessThan(46);
  });
  it("is zero for identical points", () => {
    expect(haversineKm(35.7, 51.4, 35.7, 51.4)).toBe(0);
  });
});

describe("tehranDay / windowEdges", () => {
  it("resolves Tehran local parts independently of server zone", () => {
    const { dayKey, hour } = tehranDay(NOW);
    expect(TEHRAN_TZ).toBe("Asia/Tehran");
    expect(dayKey).toBe("2026-12-06");
    expect(hour).toBe(15);
  });
  it("day edges equal Tehran midnight (UTC+3:30)", () => {
    const e = windowEdges(NOW);
    expect(new Date(e.dayStart).toISOString()).toBe("2026-12-05T20:30:00.000Z");
    expect(new Date(e.dayEnd).toISOString()).toBe("2026-12-06T20:30:00.000Z");
  });
});

describe("isLive / bucketFor", () => {
  it("a started, un-ended plan is live for 3 hours", () => {
    expect(isLive(mkPlan({ startsAt: new Date(NOW - 40 * 60_000).toISOString() }), NOW)).toBe(true);
    expect(isLive(mkPlan({ startsAt: new Date(NOW - 4 * HOUR).toISOString() }), NOW)).toBe(false);
  });
  it("a plan inside its window is live", () => {
    const p = mkPlan({
      startsAt: new Date(NOW - HOUR).toISOString(),
      endsAt: new Date(NOW + HOUR).toISOString(),
    });
    expect(isLive(p, NOW)).toBe(true);
    expect(bucketFor(p, NOW)).toBe("now");
  });
  it("rest-of-today → tonight; +5d → week; +10d → soon", () => {
    const todayLate = mkPlan({ startsAt: new Date(NOW + 3 * HOUR).toISOString() });
    expect(bucketFor(todayLate, NOW)).toBe("tonight");
    const in5 = mkPlan({ startsAt: new Date(NOW + 5 * 24 * HOUR).toISOString() });
    expect(bucketFor(in5, NOW)).toBe("week");
    const in10 = mkPlan({ startsAt: new Date(NOW + 10 * 24 * HOUR).toISOString() });
    expect(bucketFor(in10, NOW)).toBe("soon");
  });
  it("ended more than 2h ago is expired — never shown", () => {
    const old = mkPlan({
      startsAt: new Date(NOW - 6 * HOUR).toISOString(),
      endsAt: new Date(NOW - 3 * HOUR).toISOString(),
    });
    expect(bucketFor(old, NOW)).toBeNull();
  });
});

describe("filterAndRank — hard constraints never violated", () => {
  it("excludes expired, wrong-world and (when asked) paid plans", () => {
    const expired = mkPlan({ id: "x1", endsAt: new Date(NOW - 3 * HOUR).toISOString() });
    const wrongWorld = mkPlan({ id: "x2", world: "طبیعت" });
    const paid = mkPlan({ id: "x3", priceModel: "paid" });
    const good = mkPlan({ id: "x4", startsAt: new Date(NOW + HOUR).toISOString() });
    const out = filterAndRank([expired, wrongWorld, paid, good], { world: "فرهنگ", freeOnly: true }, NOW);
    expect(out.map((p) => p.id)).toEqual(["x4"]);
  });
  it("radius lens excludes far onsite plans but keeps online delivery", () => {
    const near = mkPlan({
      id: "near",
      venue: { venueName: "نزدیک", addressBand: null, city: "تهران", lat: 35.7, lng: 51.4 },
    });
    const far = mkPlan({
      id: "far",
      venue: { venueName: "دور", addressBand: null, city: "تبریز", lat: 38.08, lng: 46.29 },
    });
    const online = mkPlan({ id: "online", deliveryMode: "online", venue: { venueName: null, addressBand: null, city: null, lat: null, lng: null } });
    const out = filterAndRank([near, far, online], { lat: 35.6892, lng: 51.389, radiusKm: 25 }, NOW);
    expect(out.map((p) => p.id).sort()).toEqual(["near", "online"]);
  });
  it("ranks live first, then soonest", () => {
    const later = mkPlan({ id: "later", startsAt: new Date(NOW + 5 * HOUR).toISOString() });
    const liveNow = mkPlan({
      id: "live",
      startsAt: new Date(NOW - 20 * 60_000).toISOString(),
      endsAt: new Date(NOW + 40 * 60_000).toISOString(),
    });
    const sooner = mkPlan({ id: "sooner", startsAt: new Date(NOW + 2 * HOUR).toISOString() });
    const out = filterAndRank([later, liveNow, sooner], {}, NOW);
    expect(out.map((p) => p.id)).toEqual(["live", "sooner", "later"]);
  });
  it("honours limit", () => {
    const plans = [1, 2, 3, 4, 5].map((i) => mkPlan({ id: `p${i}`, startsAt: new Date(NOW + i * HOUR).toISOString() }));
    expect(filterAndRank(plans, { limit: 3 }, NOW)).toHaveLength(3);
  });
  it("applies the `when` hard filter BEFORE the limit slice", () => {
    // live + a few tonight items would crowd out the week/soon ones if `limit`
    // were sliced first; `when:"week"` must select from the full universe.
    const live = mkPlan({ id: "live", startsAt: new Date(NOW - 20 * 60_000).toISOString(), endsAt: new Date(NOW + 40 * 60_000).toISOString() });
    const tonight = mkPlan({ id: "tonight", startsAt: new Date(NOW + 2 * HOUR).toISOString() });
    const week = mkPlan({ id: "week", startsAt: new Date(NOW + 4 * 24 * HOUR).toISOString() });
    const out = filterAndRank([live, tonight, week], { when: "week", limit: 1 }, NOW);
    expect(out.map((p) => p.id)).toEqual(["week"]);
    expect(out).toHaveLength(1);
  });
  it("`when` returns an empty list when nothing matches that bucket", () => {
    const tonight = mkPlan({ id: "tonight", startsAt: new Date(NOW + 2 * HOUR).toISOString() });
    expect(filterAndRank([tonight], { when: "soon" }, NOW)).toEqual([]);
  });
  it("delivery-mode and price are hard filters", () => {
    const onsiteFree = mkPlan({ id: "of", deliveryMode: "onsite", priceModel: "free" });
    const onlinePaid = mkPlan({ id: "op", deliveryMode: "online", priceModel: "paid" });
    const onlineFree = mkPlan({ id: "olf", deliveryMode: "online", priceModel: "free" });
    // D02 — equal-time records tie-break on stable id ("olf" < "op").
    expect(filterAndRank([onsiteFree, onlinePaid, onlineFree], { deliveryMode: "online" }, NOW).map((p) => p.id)).toEqual(["olf", "op"]);
    expect(filterAndRank([onsiteFree, onlinePaid, onlineFree], { price: "paid" }, NOW).map((p) => p.id)).toEqual(["op"]);
    expect(filterAndRank([onsiteFree, onlinePaid, onlineFree], { deliveryMode: "onsite", price: "free" }, NOW).map((p) => p.id)).toEqual(["of"]);
  });
  it("free-text query is a hard fuzzy filter (variant + typo)", () => {
    const book = mkPlan({ id: "book", title: "کتاب‌خوانی در پارک لاله" });
    const run = mkPlan({ id: "run", title: "دوی صبحگاهی", summary: "دورهمی دویدن" });
    const out = filterAndRank([book, run], { q: "كتاب خواني" }, NOW); // Arabic glyphs + space
    expect(out.map((p) => p.id)).toEqual(["book"]);
    // near-typo still surfaces the book club, not the run
    const typo = filterAndRank([book, run], { q: "کتابخانی" }, NOW);
    expect(typo.map((p) => p.id)).toEqual(["book"]);
  });
});

describe("withDistance / bucketCounts", () => {
  it("annotates distanceKm rounded to 0.1", () => {
    const p = mkPlan({ venue: { venueName: null, addressBand: null, city: null, lat: 35.7, lng: 51.4 } });
    const out = withDistance([p], 35.6892, 51.389)[0]!;
    expect(out.distanceKm).toBeGreaterThan(1.2);
    expect(out.distanceKm).toBeLessThan(3);
    expect(Number.isInteger(out.distanceKm! * 10)).toBe(true);
  });
  it("counts buckets over the visible universe", () => {
    const live = mkPlan({
      id: "l",
      startsAt: new Date(NOW - HOUR).toISOString(),
      endsAt: new Date(NOW + 30 * 60_000).toISOString(),
    });
    const tonight = mkPlan({ id: "t", startsAt: new Date(NOW + 3 * HOUR).toISOString() });
    const week = mkPlan({ id: "w", startsAt: new Date(NOW + 4 * 24 * HOUR).toISOString() });
    const counts = bucketCounts([live, tonight, week], NOW);
    expect(counts).toEqual({ now: 1, tonight: 1, week: 1, soon: 0 });
  });
});

describe("demoWeekPlans (TD-02b honesty contract)", () => {
  const plans = demoWeekPlans(NOW);
  it("produces a full constellation (≥10 items)", () => {
    expect(plans.length).toBeGreaterThanOrEqual(10);
  });
  it("every item is demo-flagged with provenance", () => {
    for (const p of plans) {
      expect(p.demo).toBe(true);
      expect(p.source).toBe("planchie-demo");
      expect(p.checkedAt).toBe(new Date(NOW).toISOString());
      expect(p.confidence).toBeLessThanOrEqual(0.5);
    }
  });
  it("always contains something live right now", () => {
    const live = plans.filter((p) => isLive(p, NOW));
    expect(live.length).toBeGreaterThanOrEqual(1);
  });
  it("ids are unique and windows are sane", () => {
    const ids = new Set(plans.map((p) => p.id));
    expect(ids.size).toBe(plans.length);
    for (const p of plans) {
      expect(Date.parse(p.endsAt!)).toBeGreaterThan(Date.parse(p.startsAt!));
    }
  });
  it("venues carry coords + city (for the radius lens)", () => {
    for (const p of plans) {
      expect(p.venue.city).toBe("تهران");
      expect(p.venue.lat).toBeTypeOf("number");
      expect(p.venue.lng).toBeTypeOf("number");
    }
  });
});

describe("filterAndRank — soft preferences (PR06)", () => {
  it("interests reorder the pool but never remove a plan", () => {
    const soonOther = mkPlan({ id: "other", world: "طبیعت", startsAt: new Date(NOW + HOUR).toISOString() });
    const laterLiked = mkPlan({ id: "liked", world: "فرهنگ", startsAt: new Date(NOW + 5 * HOUR).toISOString() });
    const ranked = filterAndRank([soonOther, laterLiked], { interests: ["فرهنگ"] }, NOW);
    expect(ranked.map((p) => p.id)).toEqual(["liked", "other"]);
    // Without the preference the soonest plan still comes first.
    expect(filterAndRank([soonOther, laterLiked], {}, NOW).map((p) => p.id)).toEqual(["other", "liked"]);
  });

  it("saved city reorders but never filters, and needs no coordinates", () => {
    const tehran = mkPlan({
      id: "tehran",
      startsAt: new Date(NOW + 5 * HOUR).toISOString(),
      venue: { venueName: null, addressBand: null, city: "تهران", lat: null, lng: null },
    });
    const tabriz = mkPlan({
      id: "tabriz",
      startsAt: new Date(NOW + HOUR).toISOString(),
      venue: { venueName: null, addressBand: null, city: "تبریز", lat: null, lng: null },
    });
    const ranked = filterAndRank([tabriz, tehran], { city: "تهران" }, NOW);
    expect(ranked.map((p) => p.id)).toEqual(["tehran", "tabriz"]);
    expect(ranked).toHaveLength(2); // nothing removed
  });

  it("a hard filter still wins over a soft preference", () => {
    const paidLiked = mkPlan({ id: "paid", world: "فرهنگ", priceModel: "paid" });
    const freeOther = mkPlan({ id: "free", world: "طبیعت", priceModel: "free" });
    const ranked = filterAndRank([paidLiked, freeOther], { interests: ["فرهنگ"], freeOnly: true }, NOW);
    expect(ranked.map((p) => p.id)).toEqual(["free"]);
  });
});

describe("weather catalog", () => {
  it("has exactly 12 distinct destinations in Iran's bounds", () => {
    expect(WEATHER_DESTINATIONS).toHaveLength(12);
    for (const d of WEATHER_DESTINATIONS) {
      expect(d.lat).toBeGreaterThan(24);
      expect(d.lat).toBeLessThan(40);
      expect(d.lng).toBeGreaterThan(43);
      expect(d.lng).toBeLessThan(64);
      expect(weatherDestById(d.id)?.cityFa).toBe(d.cityFa);
    }
  });
  it("maps weather codes to Persian phrases", () => {
    expect(weatherCodeFa(0)).toBe("آفتابی");
    expect(weatherCodeFa(61)).toBe("بارانی");
    expect(weatherCodeFa(99)).toBe("طوفانی");
  });
});