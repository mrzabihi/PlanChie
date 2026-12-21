import { describe, expect, it } from "vitest";
import {
  DEFAULT_TZ,
  dayKeyInTz,
  dayStartInTz,
  faHourLabel,
  faTimeInTz,
  hourInTz,
  isValidTimeZone,
  nextDaysInTz,
  windowEdgesInTz,
} from "./time";
import { bucketFor, filterAndRank } from "./readmodel";
import { parseDiscoveryFilters } from "./query";
import { destinationByCity, DISCOVERY_DESTINATIONS, tzForDestination } from "./destinations";
import { searchTyped } from "../search/typed-search";
import { devCreateChannel, devResetChannels } from "../channel/dev-store";
import type { DiscoveryPlan } from "./types";

// 2026-12-06T12:00:00Z = 15:30 in Tehran (UTC+3:30).
const NOW = Date.parse("2026-12-06T12:00:00.000Z");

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

describe("SR05 — destination timezone helpers", () => {
  it("defaults to Tehran and validates IANA names", () => {
    expect(DEFAULT_TZ).toBe("Asia/Tehran");
    expect(isValidTimeZone("Asia/Tehran")).toBe(true);
    expect(isValidTimeZone("Europe/Berlin")).toBe(true);
    expect(isValidTimeZone("Not/AZone")).toBe(false);
    expect(isValidTimeZone("")).toBe(false);
  });

  it("dayKeyInTz and hourInTz resolve the same instant differently per zone", () => {
    // 2026-12-06T22:00Z = 01:30 Dec 7 in Tehran, 23:00 Dec 6 in Berlin.
    const ms = Date.parse("2026-12-06T22:00:00.000Z");
    expect(dayKeyInTz(ms, "Asia/Tehran")).toBe("2026-12-07");
    expect(hourInTz(ms, "Asia/Tehran")).toBe(1);
    expect(dayKeyInTz(ms, "Europe/Berlin")).toBe("2026-12-06");
    expect(hourInTz(ms, "Europe/Berlin")).toBe(23);
  });

  it("dayStartInTz is local midnight in the destination zone", () => {
    // Tehran midnight Dec 6 = Dec 5 20:30Z.
    expect(new Date(dayStartInTz(NOW, "Asia/Tehran")).toISOString()).toBe(
      "2026-12-05T20:30:00.000Z",
    );
    // Berlin midnight Dec 6 = Dec 5 23:00Z (UTC+1 in December).
    expect(new Date(dayStartInTz(NOW, "Europe/Berlin")).toISOString()).toBe(
      "2026-12-05T23:00:00.000Z",
    );
  });

  it("windowEdgesInTz matches the Tehran edges and shifts for another zone", () => {
    const tehran = windowEdgesInTz(NOW, "Asia/Tehran");
    expect(new Date(tehran.dayStart).toISOString()).toBe("2026-12-05T20:30:00.000Z");
    expect(new Date(tehran.dayEnd).toISOString()).toBe("2026-12-06T20:30:00.000Z");
    const berlin = windowEdgesInTz(NOW, "Europe/Berlin");
    expect(berlin.dayStart).not.toBe(tehran.dayStart);
    expect(berlin.dayEnd - berlin.dayStart).toBe(86_400_000);
  });

  it("faTimeInTz formats the destination clock time, not the local zone", () => {
    const iso = "2026-12-06T14:30:00.000Z"; // 18:00 Tehran
    const tehran = faTimeInTz(iso, "Asia/Tehran");
    expect(tehran).not.toBeNull();
    expect(tehran).toContain("۱۸");
    expect(tehran).toContain("۰۰");
    expect(faTimeInTz(null)).toBeNull();
  });

  it("faHourLabel renders Persian digits with minutes", () => {
    expect(faHourLabel(18)).toBe("۱۸:۰۰");
    expect(faHourLabel(0)).toBe("۰۰:۰۰");
  });

  it("nextDaysInTz starts at the destination's today and returns 14 unique days", () => {
    const days = nextDaysInTz(NOW, "Asia/Tehran", 14);
    expect(days).toHaveLength(14);
    expect(days[0]?.value).toBe("2026-12-06");
    expect(days[1]?.value).toBe("2026-12-07");
    expect(new Set(days.map((d) => d.value)).size).toBe(14);
    expect(days[0]?.label.length).toBeGreaterThan(0);
  });
});

describe("SR05 — destination catalog", () => {
  it("every destination carries a valid timezone", () => {
    expect(DISCOVERY_DESTINATIONS.length).toBeGreaterThan(0);
    for (const d of DISCOVERY_DESTINATIONS) {
      expect(isValidTimeZone(d.tz)).toBe(true);
    }
  });

  it("resolves a city by normalized Persian name", () => {
    expect(destinationByCity("تهران")?.id).toBe("tehran");
    expect(destinationByCity("  اصفهان ")?.id).toBe("isfahan");
    expect(destinationByCity("شهر ناشناخته")).toBeUndefined();
    expect(destinationByCity(null)).toBeUndefined();
    expect(tzForDestination("شیراز")).toBe("Asia/Tehran");
  });
});

describe("SR05 — destination-aware filtering", () => {
  // 2026-12-07T14:30:00Z = 18:00 Tehran on Dec 7.
  const TOMORROW_18 = Date.parse("2026-12-07T14:30:00.000Z");

  it("date filter uses the destination day, and takes precedence over when", () => {
    const plan = mkPlan({ startsAt: new Date(TOMORROW_18).toISOString() });
    // In Tehran it is Dec 7; in Berlin (UTC+1) it is Dec 7 15:30 too.
    expect(filterAndRank([plan], { date: "2026-12-07", tz: "Asia/Tehran" }, NOW)).toHaveLength(1);
    expect(filterAndRank([plan], { date: "2026-12-06", tz: "Asia/Tehran" }, NOW)).toHaveLength(0);
    // `date` wins over `when`: a wrong `when` does not remove a matching date.
    expect(
      filterAndRank([plan], { date: "2026-12-07", when: "now", tz: "Asia/Tehran" }, NOW),
    ).toHaveLength(1);
  });

  it("hour filter matches the destination local hour (18:00 Tehran)", () => {
    const plan = mkPlan({ startsAt: new Date(TOMORROW_18).toISOString() });
    expect(filterAndRank([plan], { hour: 18, tz: "Asia/Tehran" }, NOW)).toHaveLength(1);
    expect(filterAndRank([plan], { hour: 17, tz: "Asia/Tehran" }, NOW)).toHaveLength(0);
    // Same instant is 15:30 in Berlin — the hour filter follows the tz.
    expect(filterAndRank([plan], { hour: 15, tz: "Europe/Berlin" }, NOW)).toHaveLength(1);
  });

  it("destination is a hard city filter (normalized)", () => {
    const tehran = mkPlan({
      id: "t",
      venue: { venueName: "کافه", addressBand: null, city: "تهران", lat: null, lng: null },
    });
    const isfahan = mkPlan({
      id: "i",
      venue: { venueName: "میدان", addressBand: null, city: "اصفهان", lat: null, lng: null },
    });
    const out = filterAndRank([tehran, isfahan], { destination: "تهران" }, NOW);
    expect(out.map((p) => p.id)).toEqual(["t"]);
    // A plan with no city never matches an explicit destination.
    const noCity = mkPlan({ id: "n" });
    expect(filterAndRank([noCity], { destination: "تهران" }, NOW)).toHaveLength(0);
  });

  it("the free-text query never matches a channel name against plans", () => {
    // A plan whose title does not contain the channel name is not returned
    // by the plan filter for that term — channels are a separate result type.
    const plan = mkPlan({ title: "شب شعر", summary: "یک شب آرام" });
    expect(filterAndRank([plan], { q: "کوهنوردی" }, NOW)).toHaveLength(0);
    expect(filterAndRank([plan], { q: "شب شعر" }, NOW)).toHaveLength(1);
  });

  it("a channel-name query returns the channel and leaves the plan group empty", () => {
    devResetChannels();
    devCreateChannel({
      ownerId: "owner-1",
      handle: "kooh",
      name: "کوهنوردی تهران",
      description: null,
      visibility: "public",
      joinPolicy: "open",
      artChoice: null,
    });
    const res = searchTyped({ query: "کوهنوردی", now: NOW });
    expect(res.groups.channel.count).toBe(1);
    expect(res.groups.channel.items[0]?.href).toBe("/groups/kooh");
    // The plan group is not polluted by the channel name.
    expect(res.groups.plan.items.every((i) => i.type === "plan")).toBe(true);
    devResetChannels();
  });

  it("bucketFor evaluates the day boundary in the destination timezone", () => {
    // NOW = 12:00Z Dec 6. Tehran's day ends 20:30Z; Berlin's day ends 23:00Z.
    const late = mkPlan({ startsAt: "2026-12-06T20:00:00.000Z" }); // 23:30 Tehran
    const afterTehranMidnight = mkPlan({ startsAt: "2026-12-06T21:00:00.000Z" }); // 00:30 Dec 7 Tehran
    expect(bucketFor(late, NOW, "Asia/Tehran")).toBe("tonight");
    expect(bucketFor(afterTehranMidnight, NOW, "Asia/Tehran")).toBe("week");
    // In Berlin the same instant is still Dec 6 evening (22:00 local).
    expect(bucketFor(afterTehranMidnight, NOW, "Europe/Berlin")).toBe("tonight");
  });
});

describe("SR05 — query parsing", () => {
  it("parses destination, date, hour and tz with validation", () => {
    const sp = new URLSearchParams({
      destination: "تهران",
      date: "2026-12-07",
      hour: "18",
      tz: "Asia/Tehran",
    });
    const f = parseDiscoveryFilters(sp);
    expect(f.destination).toBe("تهران");
    expect(f.date).toBe("2026-12-07");
    expect(f.hour).toBe(18);
    expect(f.tz).toBe("Asia/Tehran");
  });

  it("drops invalid date, hour and tz values", () => {
    const bad = parseDiscoveryFilters(
      new URLSearchParams({ date: "07-12-2026", hour: "24", tz: "Not/AZone" }),
    );
    expect(bad.date).toBeUndefined();
    expect(bad.hour).toBeUndefined();
    expect(bad.tz).toBeUndefined();
    const neg = parseDiscoveryFilters(new URLSearchParams({ hour: "-1" }));
    expect(neg.hour).toBeUndefined();
    const frac = parseDiscoveryFilters(new URLSearchParams({ hour: "18.5" }));
    expect(frac.hour).toBeUndefined();
  });

  it("keeps the soft city preference separate from the hard destination", () => {
    const f = parseDiscoveryFilters(new URLSearchParams({ city: "تهران" }));
    expect(f.city).toBe("تهران");
    expect(f.destination).toBeUndefined();
  });
});
