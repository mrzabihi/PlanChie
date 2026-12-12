/**
 * Calendar readmodel — the real month view of published public plans.
 *
 * Unlike the discovery readmodel (which ranks a universe and deliberately
 * leaves its live PG path unwired), the calendar is a plain, honest read of
 * the plan table: published + public + not deleted, grouped by their Tehran
 * local start day. No ranking, no fabrication — an empty month is empty.
 *
 * Dev (no DB) mode reads the same dev store + demo-week constellation the
 * discovery surface uses, so the calendar is never blank in a dev session and
 * every demo item keeps its `demo: true` flag for the UI badge.
 */

import { and, eq, gte, isNull, lt } from "drizzle-orm";
import { db, plan as planTable, planLocation as planLocationTable } from "@planchie/db";
import { isDevNoDbMode } from "../dev-mode";
import { devListPublishedPublic, type DevPlan } from "../plan/dev-store";
import { demoWeekPlans } from "../discovery/demo-week";
import { isLiveWindow, tehranDay } from "../discovery/readmodel";
import type { DiscoveryPlan } from "../discovery/types";
import { jalaliMonthLength, toGregorian } from "../jalali/jalali";

const TEHRAN_OFFSET_MS = 3.5 * 3600_000;
const DAY_MS = 86_400_000;

export interface CalendarEvent {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string | null;
  world: string | null;
  deliveryMode: "onsite" | "online" | "hybrid";
  priceModel: "free" | "paid";
  venueName: string | null;
  city: string | null;
  /** True while startsAt <= now < endsAt (honest, server-clock derived). */
  live: boolean;
  /** Demo/sample datum — the UI MUST show the «نمونه» badge. */
  demo: boolean;
  source: string;
}

export interface CalendarMonthResult {
  jy: number;
  jm: number;
  mode: "demo" | "live";
  /** True when the live PG source is wired for this environment. */
  dataWired: boolean;
  notice_fa: string | null;
  /** Tehran dayKey (YYYY-MM-DD) → that day's events, sorted by start time. */
  byDay: Record<string, CalendarEvent[]>;
  totalEvents: number;
}

/** Tehran-midnight epoch ms for a Gregorian civil date. */
function tehranDayStartMs(gy: number, gm: number, gd: number): number {
  return Date.UTC(gy, gm - 1, gd) - TEHRAN_OFFSET_MS;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function dayKeyOf(gy: number, gm: number, gd: number): string {
  return `${gy}-${pad2(gm)}-${pad2(gd)}`;
}

function devToEvent(p: DevPlan, now: number): CalendarEvent {
  return {
    id: p.id,
    title: p.title,
    startsAt: p.startsAt ?? "",
    endsAt: p.endsAt,
    world: p.world,
    deliveryMode: p.deliveryMode,
    priceModel: p.priceModel,
    venueName: p.location?.venueName ?? null,
    city: p.location?.city ?? null,
    live: isLiveWindow(p.startsAt, p.endsAt, now),
    demo: true,
    source: "planchie-dev",
  };
}

function discoveryToEvent(p: DiscoveryPlan, now: number): CalendarEvent {
  return {
    id: p.id,
    title: p.title,
    startsAt: p.startsAt ?? "",
    endsAt: p.endsAt,
    world: p.world,
    deliveryMode: p.deliveryMode,
    priceModel: p.priceModel,
    venueName: p.venue.venueName,
    city: p.venue.city,
    live: isLiveWindow(p.startsAt, p.endsAt, now),
    demo: p.demo,
    source: p.source,
  };
}

/**
 * Read one Jalali month of published public plans, grouped by Tehran day.
 *
 * `now` is explicit so tests can pin the clock and "live" is deterministic.
 */
export async function getCalendarMonth(
  jy: number,
  jm: number,
  now: number,
): Promise<CalendarMonthResult> {
  const length = jalaliMonthLength(jy, jm);
  const firstG = toGregorian(jy, jm, 1);
  const lastG = toGregorian(jy, jm, length);
  const firstKey = dayKeyOf(firstG.gy, firstG.gm, firstG.gd);
  const lastKey = dayKeyOf(lastG.gy, lastG.gm, lastG.gd);
  const rangeStart = tehranDayStartMs(firstG.gy, firstG.gm, firstG.gd);
  const rangeEnd = tehranDayStartMs(lastG.gy, lastG.gm, lastG.gd) + DAY_MS;

  const mode: CalendarMonthResult["mode"] = isDevNoDbMode() ? "demo" : "live";
  let events: CalendarEvent[];
  let dataWired = true;

  if (mode === "demo") {
    events = [
      ...demoWeekPlans(now).map((p) => discoveryToEvent(p, now)),
      ...devListPublishedPublic().map((p) => devToEvent(p, now)),
    ];
  } else {
    // Live PG read: a plain, indexed select on the public+published partial
    // index (plan_public_published_idx). No ranking, no joins beyond venue.
    const rows = await db
      .select({
        id: planTable.id,
        title: planTable.title,
        startsAt: planTable.startsAt,
        endsAt: planTable.endsAt,
        world: planTable.world,
        deliveryMode: planTable.deliveryMode,
        priceModel: planTable.priceModel,
        venueName: planLocationTable.venueName,
      })
      .from(planTable)
      .leftJoin(planLocationTable, eq(planLocationTable.planId, planTable.id))
      .where(
        and(
          eq(planTable.visibility, "public"),
          eq(planTable.status, "published"),
          isNull(planTable.deletedAt),
          gte(planTable.startsAt, new Date(rangeStart)),
          lt(planTable.startsAt, new Date(rangeEnd)),
        ),
      )
      .orderBy(planTable.startsAt);

    events = rows
      .filter((r): r is typeof r & { startsAt: Date } => r.startsAt !== null)
      .map((r) => {
        const startsAt = r.startsAt.toISOString();
        const endsAt = r.endsAt ? r.endsAt.toISOString() : null;
        return {
          id: r.id,
          title: r.title,
          startsAt,
          endsAt,
          world: r.world,
          deliveryMode: r.deliveryMode as CalendarEvent["deliveryMode"],
          priceModel: r.priceModel as CalendarEvent["priceModel"],
          venueName: r.venueName,
          city: null,
          live: isLiveWindow(startsAt, endsAt, now),
          demo: false,
          source: "planchie",
        };
      });
    dataWired = true;
  }

  // Group by Tehran start day, keeping only events inside this month.
  const byDay: Record<string, CalendarEvent[]> = {};
  let totalEvents = 0;
  for (const ev of events) {
    if (ev.startsAt === "") continue;
    const { dayKey } = tehranDay(Date.parse(ev.startsAt));
    if (dayKey < firstKey || dayKey > lastKey) continue;
    (byDay[dayKey] ??= []).push(ev);
    totalEvents += 1;
  }
  for (const key of Object.keys(byDay)) {
    byDay[key]!.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  }

  return {
    jy,
    jm,
    mode,
    dataWired,
    notice_fa:
      mode === "demo" ? "این داده‌ها نمونهٔ توسعه‌اند، نه تجربه‌های واقعی" : null,
    byDay,
    totalEvents,
  };
}
