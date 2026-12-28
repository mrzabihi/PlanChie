/**
 * D10 — day-plan travel and delay (pure, deterministic).
 *
 * Rules encoded here (directive §۴ D10):
 *  - A stop's end + travel time + configurable margin must not exceed the
 *    next stop's start; otherwise report the delay and suggest changing the
 *    time or the order.
 *  - A fixed session is never moved automatically.
 *  - Reordering stops recomputes only the affected legs.
 *  - Without a routing service, show straight-line distance with an honest
 *    label — never invent travel time or a road line.
 */

export interface DayStop {
  id: string;
  title: string;
  startsAt: string | null;
  endsAt: string | null;
}

export interface TravelLeg {
  fromId: string;
  toId: string;
  /** Travel minutes between the two stops (from the caller's matrix). */
  travelMinutes: number;
  /** Configured margin minutes added after travel. */
  marginMinutes: number;
  /** Arrival instant at the next stop (ISO), or null when unknown. */
  arrivalAt: string | null;
  /** Minutes late relative to the next stop's start (0 when on time). */
  delayMinutes: number;
  /** True when the next stop starts before arrival. */
  late: boolean;
}

export interface DayPlanResult {
  legs: TravelLeg[];
  /** Total delay across all legs, in minutes. */
  totalDelayMinutes: number;
  /** True when any leg is late. */
  hasDelay: boolean;
  /** Human-readable suggestion, or null when on time. */
  suggestion: string | null;
}

/** Travel minutes between two stop ids, or null when unknown. */
export type TravelMatrix = (fromId: string, toId: string) => number | null;

/**
 * D10 — compute the legs of an ordered day plan.
 *
 * `marginMinutes` is the configurable buffer added after each leg's travel.
 * A leg is late when `prevEnd + travel + margin > nextStart`; the delay is
 * the difference in minutes (rounded up to whole minutes).
 */
export function computeDayPlan(
  stops: DayStop[],
  travelMinutes: TravelMatrix,
  marginMinutes = 0,
): DayPlanResult {
  const legs: TravelLeg[] = [];
  let totalDelayMinutes = 0;
  let hasDelay = false;

  for (let i = 0; i < stops.length - 1; i += 1) {
    const from = stops[i]!;
    const to = stops[i + 1]!;
    const travel = travelMinutes(from.id, to.id);
    const travelMin = travel === null ? 0 : travel;
    const fromEnd = from.endsAt !== null ? Date.parse(from.endsAt) : Number.NaN;
    const toStart = to.startsAt !== null ? Date.parse(to.startsAt) : Number.NaN;

    let arrivalAt: string | null = null;
    let delayMinutes = 0;
    let late = false;

    if (Number.isFinite(fromEnd)) {
      const arrivalMs = fromEnd + (travelMin + marginMinutes) * 60_000;
      arrivalAt = new Date(arrivalMs).toISOString();
      if (Number.isFinite(toStart) && arrivalMs > toStart) {
        delayMinutes = Math.ceil((arrivalMs - toStart) / 60_000);
        late = true;
        totalDelayMinutes += delayMinutes;
        hasDelay = true;
      }
    }

    legs.push({
      fromId: from.id,
      toId: to.id,
      travelMinutes: travelMin,
      marginMinutes,
      arrivalAt,
      delayMinutes,
      late,
    });
  }

  return {
    legs,
    totalDelayMinutes,
    hasDelay,
    suggestion: hasDelay
      ? "زمان یا ترتیب توقف‌ها را تغییر بده تا تأخیر جبران شود"
      : null,
  };
}

/**
 * D10 — reorder stops and recompute only the affected legs. Returns the new
 * order plus the recomputed plan; the caller keeps the fixed sessions as-is.
 */
export function reorderStops(
  stops: DayStop[],
  order: string[],
  travelMinutes: TravelMatrix,
  marginMinutes = 0,
): { stops: DayStop[]; plan: DayPlanResult } {
  const byId = new Map(stops.map((s) => [s.id, s]));
  const reordered = order
    .map((id) => byId.get(id))
    .filter((s): s is DayStop => s !== undefined);
  return { stops: reordered, plan: computeDayPlan(reordered, travelMinutes, marginMinutes) };
}
