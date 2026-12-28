/**
 * Reference fixture for the Discovery acceptance scenarios (T01–T14).
 *
 * Directive §۶ — test data ONLY, deletable, never seeded into a real store.
 * The clock is frozen at Wednesday 2026-12-23 17:00 Asia/Tehran.
 *
 * Records (one Tehran test bbox):
 *  A — event, two sessions: today 18:00–19:00 free, tomorrow 18:00–19:00 paid
 *  B — event, paid, today 20:00–21:00, SAME coordinates as A
 *  C — plan, free, public, today 19:00–20:00, joinPolicy "approval"
 *  D — plan, invite_only (never discoverable)
 *  E — event, online, free, today 18:30–19:30 (no coordinates)
 *  F — event, cancelled, today 19:00–20:00
 *  G — venue (cafe), paid, today 17:00–17:50 (T11 travel leg)
 *
 * Every session ends the same local day it starts (directive §۶).
 */

import type { DiscoveryPlan } from "./types";

/** Wednesday 2026-12-23 17:00 Asia/Tehran (UTC+3:30, no DST). */
export const REFERENCE_NOW = Date.parse("2026-12-23T17:00:00+03:30");

/** Today's local date key in Tehran. */
export const REFERENCE_TODAY = "2026-12-23";
/** Tomorrow's local date key in Tehran. */
export const REFERENCE_TOMORROW = "2026-12-24";

/** One Tehran test bbox: [west, south, east, north]. */
export const TEHRAN_TEST_BBOX: [number, number, number, number] = [
  51.3, 35.65, 51.5, 35.8,
];

/** Build an ISO instant from a Tehran wall-clock date/time. */
export function tehranIso(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute = 0,
): string {
  const utcMs = Date.UTC(year, month - 1, day, hour, minute) - 3.5 * 3600_000;
  return new Date(utcMs).toISOString();
}

/** Shared venue coordinates for A and B (same place → same-point list). */
export const SHARED_POINT = { lat: 35.7153, lng: 51.4043 } as const;

const CHECKED_AT = "2026-12-23T13:00:00.000Z";

function base(overrides: Partial<DiscoveryPlan> & Pick<DiscoveryPlan, "id" | "title">): DiscoveryPlan {
  return {
    id: overrides.id,
    title: overrides.title,
    summary: overrides.summary ?? null,
    world: overrides.world ?? "culture",
    deliveryMode: overrides.deliveryMode ?? "onsite",
    priceModel: overrides.priceModel ?? "free",
    capacity: overrides.capacity ?? null,
    seatsTaken: overrides.seatsTaken ?? 0,
    startsAt: overrides.startsAt ?? null,
    endsAt: overrides.endsAt ?? null,
    venue: overrides.venue ?? {
      venueName: null,
      addressBand: null,
      city: "تهران",
      lat: null,
      lng: null,
    },
    live: false,
    demo: true,
    source: "reference-fixture",
    checkedAt: CHECKED_AT,
    confidence: 0.5,
    artChoice: null,
    kind: overrides.kind ?? "plan",
    occurrenceId: overrides.occurrenceId ?? null,
    status: overrides.status ?? "published",
    joinPolicy: overrides.joinPolicy ?? "open",
    priceKnown: overrides.priceKnown ?? true,
    priceUnit: overrides.priceUnit ?? null,
  };
}

const sharedVenue = {
  venueName: "سالن آزمون",
  addressBand: "مرکز شهر",
  city: "تهران",
  lat: SHARED_POINT.lat,
  lng: SHARED_POINT.lng,
};

/** A — event with two sessions at one place (today free, tomorrow paid). */
export const A_TODAY: DiscoveryPlan = base({
  id: "A",
  title: "رویداد الف",
  kind: "event",
  occurrenceId: "A-s1",
  priceModel: "free",
  startsAt: tehranIso(2026, 12, 23, 18, 0),
  endsAt: tehranIso(2026, 12, 23, 19, 0),
  venue: sharedVenue,
});

export const A_TOMORROW: DiscoveryPlan = base({
  id: "A",
  title: "رویداد الف",
  kind: "event",
  occurrenceId: "A-s2",
  priceModel: "paid",
  startsAt: tehranIso(2026, 12, 24, 18, 0),
  endsAt: tehranIso(2026, 12, 24, 19, 0),
  venue: sharedVenue,
});

/** B — paid event today 20:00 at the SAME coordinates as A. */
export const B: DiscoveryPlan = base({
  id: "B",
  title: "رویداد ب",
  kind: "event",
  occurrenceId: "B-s1",
  priceModel: "paid",
  startsAt: tehranIso(2026, 12, 23, 20, 0),
  endsAt: tehranIso(2026, 12, 23, 21, 0),
  venue: sharedVenue,
});

/** C — public free plan today 19:00 with host approval join policy. */
export const C: DiscoveryPlan = base({
  id: "C",
  title: "پلن ج",
  kind: "plan",
  priceModel: "free",
  joinPolicy: "approval",
  startsAt: tehranIso(2026, 12, 23, 19, 0),
  endsAt: tehranIso(2026, 12, 23, 20, 0),
  venue: {
    venueName: "کافه آزمون",
    addressBand: "مرکز شهر",
    city: "تهران",
    lat: 35.72,
    lng: 51.41,
  },
});

/** D — invite-only plan (must never be discoverable). */
export const D: DiscoveryPlan = base({
  id: "D",
  title: "پلن دعوتی",
  kind: "plan",
  priceModel: "free",
  joinPolicy: "invite_only",
  startsAt: tehranIso(2026, 12, 23, 19, 0),
  endsAt: tehranIso(2026, 12, 23, 20, 0),
  venue: {
    venueName: "مکان خصوصی",
    addressBand: "مرکز شهر",
    city: "تهران",
    lat: 35.73,
    lng: 51.42,
  },
});

/** E — online free event today (no coordinates → never pinned). */
export const E: DiscoveryPlan = base({
  id: "E",
  title: "رویداد آنلاین",
  kind: "event",
  occurrenceId: "E-s1",
  deliveryMode: "online",
  priceModel: "free",
  startsAt: tehranIso(2026, 12, 23, 18, 30),
  endsAt: tehranIso(2026, 12, 23, 19, 30),
  venue: {
    venueName: null,
    addressBand: null,
    city: null,
    lat: null,
    lng: null,
  },
});

/** F — cancelled event today. */
export const F: DiscoveryPlan = base({
  id: "F",
  title: "رویداد لغوشده",
  kind: "event",
  occurrenceId: "F-s1",
  status: "cancelled",
  priceModel: "free",
  startsAt: tehranIso(2026, 12, 23, 19, 0),
  endsAt: tehranIso(2026, 12, 23, 20, 0),
  venue: {
    venueName: "سالن آزمون",
    addressBand: "مرکز شهر",
    city: "تهران",
    lat: 35.71,
    lng: 51.4,
  },
});

/** G — cafe venue, paid, today 17:00–17:50 (T11 travel leg). */
export const G: DiscoveryPlan = base({
  id: "G",
  title: "کافه آزمون",
  kind: "venue",
  priceModel: "paid",
  startsAt: tehranIso(2026, 12, 23, 17, 0),
  endsAt: tehranIso(2026, 12, 23, 17, 50),
  venue: {
    venueName: "کافه آزمون",
    addressBand: "مرکز شهر",
    city: "تهران",
    lat: 35.705,
    lng: 51.395,
  },
});

/** The full reference set (A–G). */
export const REFERENCE_PLANS: DiscoveryPlan[] = [
  A_TODAY,
  A_TOMORROW,
  B,
  C,
  D,
  E,
  F,
  G,
];

/** Arabic-kaf «كافه» (U+0643) — the T13 equivalence input. */
export const KAFE_ARABIC = "\u0643\u0627\u0641\u0647";
/** Persian-kaf «کافه» (U+06A9) — the T13 equivalence input. */
export const KAFE_PERSIAN = "\u06A9\u0627\u0641\u0647";
