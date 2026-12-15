/**
 * Admin Control Center — BI readmodel (task #28).
 *
 * Turns the REAL dev/no-DB stores into a time-series business-intelligence
 * snapshot: daily activity buckets, period-over-period growth deltas, the
 * North Star (verified completed participations per week), and a plan-pipeline
 * snapshot. Every number is derived from an actual store row; when a store is
 * empty the bucket is 0 and the UI must say «داده‌ای ثبت نشده» rather than
 * invent a value.
 *
 * Honesty rules baked in here:
 *  - Money metrics are NOT instrumented (no order/membership store exists yet),
 *    so `money.instrumented` is false and the UI shows the reason, never a 0.
 *  - The "pipeline" is a CURRENT snapshot of plan status, not a historical
 *    cohort funnel — the stores keep only the latest status, so a true
 *    stage-to-stage conversion cannot be computed. The UI labels it as a
 *    snapshot.
 *
 * Pure aggregation over store reads; no I/O beyond the in-memory stores.
 */
import { isDevNoDbMode } from "../dev-mode";
import { devListUsers } from "../auth/dev-store";
import { devListAllPlans } from "../plan/dev-store";
import { devListAllCheckIns } from "../check-in/dev-store";
import { devListAllStamps } from "../passport/dev-store";
import { devListAllIssuedStamps } from "../passport/issued-store";
import { devListRatings } from "../reputation/dev-store";

export interface BiRange {
  /** Window length in days (7 / 30 / 90). */
  days: number;
  /** Inclusive start day (UTC, YYYY-MM-DD). */
  from: string;
  /** Inclusive end day (UTC, YYYY-MM-DD) — today. */
  to: string;
}

/** One daily bucket. All counts are events created/occurred on that UTC day. */
export interface BiPoint {
  date: string; // YYYY-MM-DD (UTC)
  users: number;
  plans: number;
  checkIns: number;
  stamps: number;
  ratings: number;
}

export interface BiTotals {
  users: number;
  plans: number;
  checkIns: number;
  stamps: number;
  ratings: number;
}

/**
 * Period-over-period change. `pct` is null when the previous period was 0 and
 * the current is non-zero (a percentage from zero is undefined — the UI shows
 * «جدید» instead of a fake ∞).
 */
export interface BiDelta {
  current: number;
  previous: number;
  pct: number | null;
}

export interface BiPipelineStage {
  key: string;
  label: string;
  count: number;
  /** Share of all non-deleted plans, 0–1. */
  share: number;
}

export interface BiSnapshot {
  asOf: string;
  /** False when the dev/no-DB stores are not active (production uses the DB path). */
  devMode: boolean;
  range: BiRange;
  /** Daily buckets, oldest → newest, exactly `range.days` entries. */
  series: BiPoint[];
  totals: BiTotals;
  previousTotals: BiTotals;
  deltas: {
    users: BiDelta;
    plans: BiDelta;
    checkIns: BiDelta;
    stamps: BiDelta;
    ratings: BiDelta;
  };
  /** North Star: verified completed participations in the trailing 7 days. */
  northStar: { value: number; windowDays: number; perWeek: number };
  /** Current plan-status pipeline (a snapshot, not a cohort funnel). */
  pipeline: BiPipelineStage[];
  /** Money metrics are not yet instrumented — surfaced honestly, never faked. */
  money: { instrumented: boolean; reason: string | null };
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** UTC day key (YYYY-MM-DD) for a millisecond timestamp. */
function dayKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Parse an ISO string or ms number to ms; returns null on an invalid value. */
function toMs(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const ms = typeof value === "number" ? value : Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

/** Start-of-UTC-day for a timestamp. */
function startOfDay(ms: number): number {
  const d = new Date(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

function emptyTotals(): BiTotals {
  return { users: 0, plans: 0, checkIns: 0, stamps: 0, ratings: 0 };
}

function delta(current: number, previous: number): BiDelta {
  let pct: number | null;
  if (previous === 0) pct = current === 0 ? 0 : null;
  else pct = Math.round(((current - previous) / previous) * 1000) / 10;
  return { current, previous, pct };
}

/** Clamp the requested window to a sane set so a caller cannot ask for 10 years. */
export function normalizeBiDays(days: number | undefined): number {
  if (!days || !Number.isFinite(days)) return 30;
  if (days <= 7) return 7;
  if (days <= 30) return 30;
  return 90;
}

/**
 * Build the BI snapshot from the live stores. Returns an all-zero snapshot
 * (never throws) when dev mode is off, so the admin UI renders an honest empty
 * state instead of a 500.
 */
export function buildBiSnapshot(daysInput?: number, now: Date = new Date()): BiSnapshot {
  const days = normalizeBiDays(daysInput);
  const devMode = isDevNoDbMode();
  const asOf = now.toISOString();

  const todayStart = startOfDay(now.getTime());
  const fromMs = todayStart - (days - 1) * DAY_MS;
  const windowEndMs = todayStart + DAY_MS; // exclusive upper bound (end of today)
  const prevFromMs = fromMs - days * DAY_MS;

  const range: BiRange = {
    days,
    from: dayKey(fromMs),
    to: dayKey(todayStart),
  };

  if (!devMode) {
    const series: BiPoint[] = Array.from({ length: days }, (_, i) => ({
      date: dayKey(fromMs + i * DAY_MS),
      users: 0,
      plans: 0,
      checkIns: 0,
      stamps: 0,
      ratings: 0,
    }));
    return {
      asOf,
      devMode: false,
      range,
      series,
      totals: emptyTotals(),
      previousTotals: emptyTotals(),
      deltas: {
        users: delta(0, 0),
        plans: delta(0, 0),
        checkIns: delta(0, 0),
        stamps: delta(0, 0),
        ratings: delta(0, 0),
      },
      northStar: { value: 0, windowDays: 7, perWeek: 0 },
      pipeline: [],
      money: { instrumented: false, reason: "در حالت بدون پایگاه‌داده، دادهٔ مالی ثبت نمی‌شود" },
    };
  }

  // Collect event timestamps per metric.
  const userMs = devListUsers()
    .map((u) => toMs(u.createdAt))
    .filter((v): v is number => v !== null);
  const planMs = devListAllPlans()
    .filter((p) => p.deletedAt === null)
    .map((p) => toMs(p.createdAt))
    .filter((v): v is number => v !== null);
  const checkInMs = devListAllCheckIns()
    .map((c) => toMs(c.checkedInAt))
    .filter((v): v is number => v !== null);
  // Real earned stamps (issued store) + demo ledger fallback.
  const stampMs = [
    ...devListAllIssuedStamps().map((s) => toMs(s.issuedAt)),
    ...devListAllStamps().map((s) => toMs(s.earnedAt)),
  ].filter((v): v is number => v !== null);
  const ratingMs = devListRatings()
    .map((r) => toMs(r.createdAt))
    .filter((v): v is number => v !== null);

  // Bucket the current window by day.
  const buckets = new Map<string, BiPoint>();
  const series: BiPoint[] = [];
  for (let i = 0; i < days; i++) {
    const date = dayKey(fromMs + i * DAY_MS);
    const point: BiPoint = { date, users: 0, plans: 0, checkIns: 0, stamps: 0, ratings: 0 };
    buckets.set(date, point);
    series.push(point);
  }

  const inWindow = (ms: number) => ms >= fromMs && ms < windowEndMs;
  const inPrev = (ms: number) => ms >= prevFromMs && ms < fromMs;

  const totals = emptyTotals();
  const previousTotals = emptyTotals();

  const tally = (
    values: number[],
    key: keyof Omit<BiPoint, "date">,
    totalKey: keyof BiTotals,
  ) => {
    for (const ms of values) {
      if (inWindow(ms)) {
        const point = buckets.get(dayKey(ms));
        if (point) point[key] += 1;
        totals[totalKey] += 1;
      } else if (inPrev(ms)) {
        previousTotals[totalKey] += 1;
      }
    }
  };

  tally(userMs, "users", "users");
  tally(planMs, "plans", "plans");
  tally(checkInMs, "checkIns", "checkIns");
  tally(stampMs, "stamps", "stamps");
  tally(ratingMs, "ratings", "ratings");

  // North Star: verified completed participations in the trailing 7 days.
  const northStarFrom = todayStart - 6 * DAY_MS;
  const northStarValue = checkInMs.filter((ms) => ms >= northStarFrom && ms < windowEndMs).length;

  // Plan pipeline — a CURRENT status snapshot (not a cohort funnel).
  const plans = devListAllPlans().filter((p) => p.deletedAt === null);
  const stageOf = (status: string): string => {
    if (status === "draft") return "draft";
    if (status === "pending_review" || status === "needs_revision") return "pending";
    if (status === "published" || status === "full" || status === "in_progress" || status === "approved")
      return "published";
    if (status === "completed") return "completed";
    return "other";
  };
  const stageCounts = new Map<string, number>();
  for (const p of plans) {
    const key = stageOf(p.status);
    stageCounts.set(key, (stageCounts.get(key) ?? 0) + 1);
  }
  const totalPlans = plans.length || 1;
  const STAGE_LABELS: Array<[string, string]> = [
    ["draft", "پیش‌نویس"],
    ["pending", "در انتظار بازبینی"],
    ["published", "منتشرشده"],
    ["completed", "تکمیل‌شده"],
    ["other", "بایگانی یا لغو"],
  ];
  const pipeline: BiPipelineStage[] = STAGE_LABELS.map(([key, label]) => {
    const count = stageCounts.get(key) ?? 0;
    return { key, label, count, share: plans.length === 0 ? 0 : count / totalPlans };
  });

  return {
    asOf,
    devMode: true,
    range,
    series,
    totals,
    previousTotals,
    deltas: {
      users: delta(totals.users, previousTotals.users),
      plans: delta(totals.plans, previousTotals.plans),
      checkIns: delta(totals.checkIns, previousTotals.checkIns),
      stamps: delta(totals.stamps, previousTotals.stamps),
      ratings: delta(totals.ratings, previousTotals.ratings),
    },
    northStar: { value: northStarValue, windowDays: 7, perWeek: northStarValue },
    pipeline,
    money: {
      instrumented: false,
      reason: "دادهٔ مالی (سفارش و عضویت) هنوز در این نسخه ثبت نمی‌شود",
    },
  };
}
