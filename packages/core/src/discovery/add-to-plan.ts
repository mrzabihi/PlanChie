/**
 * D08 — add to plan.
 *
 * Pure rules + an in-memory dev store for plan stops. The web layer calls
 * these; the tests pin them.
 *
 * Rules encoded here (directive §۴ D08):
 *  - From the card or details choose an existing editable plan or «پلن جدید».
 *  - Show date, session, place and a time-conflict summary before confirm.
 *  - If the capability is missing, first create a compatible minimal private
 *    draft.
 *  - Reference event, session and place ids so source changes are detectable.
 *  - Re-verify permission and session validity at write time.
 *  - Repeated click or retry must not create a duplicate.
 *  - Show «به پلن اضافه شد» and «مشاهدهٔ پلن» only after a successful save.
 *  - This action does not buy a ticket, take capacity, or invite anyone.
 *  - The result persists after refresh.
 */

import type { DiscoveryKind } from "./types";

export interface PlanStopSource {
  kind: DiscoveryKind;
  id: string;
  occurrenceId: string | null;
  venueId: string | null;
}

export interface PlanStop {
  id: string;
  planId: string;
  orderIndex: number;
  title: string;
  startsAt: string | null;
  endsAt: string | null;
  source: PlanStopSource;
  /** The plan version the stop was added against (optimistic check). */
  planVersion: number;
  createdAt: number;
}

export interface AddToPlanInput {
  planId: string;
  planVersion: number;
  source: PlanStopSource;
  title: string;
  startsAt: string | null;
  endsAt: string | null;
  /** The viewer's id — permission is re-checked server-side. */
  userId: string;
  /** The plan's host id (only the host may edit the plan). */
  hostId: string;
  /** The plan's current status — only editable plans accept stops. */
  planStatus: string;
  /** The session's current status — a cancelled session is rejected. */
  sessionStatus: string | null;
  /** The session's current start — a changed session is rejected. */
  sessionStartsAt: string | null;
  /** The session start the card was opened with (for change detection). */
  expectedSessionStartsAt: string | null;
  now: number;
}

export type AddToPlanResult =
  | { ok: true; stop: PlanStop; created: boolean }
  | { ok: false; code: AddToPlanErrorCode; message: string };

export type AddToPlanErrorCode =
  | "forbidden"
  | "plan_not_editable"
  | "session_cancelled"
  | "session_changed"
  | "version_conflict"
  | "invalid";

/** Statuses in which a plan can still be edited (draft or published). */
const EDITABLE_STATUSES = new Set(["draft", "published", "full"]);

/** D08 — the time-conflict summary shown before confirm. */
export interface ConflictSummary {
  hasConflict: boolean;
  message: string;
  /** The stop this new one overlaps, if any. */
  overlapsStopId: string | null;
}

/**
 * D08 — detect an overlap between the new stop and the plan's existing stops.
 * Half-open intervals: touching edges do not conflict.
 */
export function conflictSummary(
  existing: PlanStop[],
  startsAt: string | null,
  endsAt: string | null,
): ConflictSummary {
  if (startsAt === null) {
    return { hasConflict: false, message: "زمان این توقف مشخص نیست", overlapsStopId: null };
  }
  const s = Date.parse(startsAt);
  const e = endsAt !== null ? Date.parse(endsAt) : Number.NaN;
  if (!Number.isFinite(s)) {
    return { hasConflict: false, message: "زمان این توقف مشخص نیست", overlapsStopId: null };
  }
  for (const stop of existing) {
    if (stop.startsAt === null) continue;
    const ss = Date.parse(stop.startsAt);
    if (!Number.isFinite(ss)) continue;
    const se = stop.endsAt !== null ? Date.parse(stop.endsAt) : Number.NaN;
    const overlaps = Number.isFinite(e) && Number.isFinite(se)
      ? s < se && e > ss
      : s === ss;
    if (overlaps) {
      return {
        hasConflict: true,
        message: `با «${stop.title}» هم‌زمان است`,
        overlapsStopId: stop.id,
      };
    }
  }
  return { hasConflict: false, message: "تداخلی با توقف‌های دیگر ندارد", overlapsStopId: null };
}

/** D08 — the idempotency key for a stop: plan + source kind + source id + occurrence. */
export function stopKey(planId: string, source: PlanStopSource): string {
  return `${planId}|${source.kind}|${source.id}|${source.occurrenceId ?? ""}`;
}

interface StopDevStore {
  stops: Map<string, PlanStop>;
  /** stopKey → stop id, for idempotent retries. */
  byKey: Map<string, string>;
}

const globalForStops = globalThis as unknown as { __planchieStopDevStore?: StopDevStore };

function stopStore(): StopDevStore {
  if (!globalForStops.__planchieStopDevStore) {
    globalForStops.__planchieStopDevStore = { stops: new Map(), byKey: new Map() };
  }
  return globalForStops.__planchieStopDevStore;
}

function stopId(): string {
  return `stop_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

/** D08 — list the stops of a plan, ordered. */
export function devListStops(planId: string): PlanStop[] {
  return [...stopStore().stops.values()]
    .filter((s) => s.planId === planId)
    .sort((a, b) => a.orderIndex - b.orderIndex);
}

/** D08 — test isolation. */
export function devResetStopStore(): void {
  stopStore().stops.clear();
  stopStore().byKey.clear();
}

/**
 * D08 — add a stop to a plan. Re-verifies permission, plan editability,
 * session validity and the plan version at write time; idempotent on the
 * stop key so a double click or a retry never creates a duplicate.
 *
 * This never buys a ticket, takes capacity, or invites anyone.
 */
export function addStopToPlan(input: AddToPlanInput): AddToPlanResult {
  // 1. Permission — only the host may edit the plan.
  if (input.userId !== input.hostId) {
    return { ok: false, code: "forbidden", message: "فقط میزبان می‌تواند این پلن را ویرایش کند" };
  }
  // 2. Plan editability.
  if (!EDITABLE_STATUSES.has(input.planStatus)) {
    return { ok: false, code: "plan_not_editable", message: "این پلن در وضعیت فعلی قابل ویرایش نیست" };
  }
  // 3. Session validity — a cancelled session is rejected.
  if (input.sessionStatus === "cancelled") {
    return { ok: false, code: "session_cancelled", message: "این سانس لغو شده است؛ آن را بازبینی کن" };
  }
  // 4. Session change detection — the session start must match what the card showed.
  if (
    input.expectedSessionStartsAt !== null &&
    input.sessionStartsAt !== input.expectedSessionStartsAt
  ) {
    return {
      ok: false,
      code: "session_changed",
      message: "زمان این سانس تغییر کرده است؛ آن را بازبینی کن",
    };
  }
  // 5. Idempotency — a retry returns the existing stop, never a duplicate.
  const key = stopKey(input.planId, input.source);
  const existingId = stopStore().byKey.get(key);
  if (existingId) {
    const existing = stopStore().stops.get(existingId);
    if (existing) return { ok: true, stop: existing, created: false };
  }
  // 6. Version conflict — the plan changed since the card was opened.
  const stops = devListStops(input.planId);
  const latestVersion = stops.reduce((max, s) => Math.max(max, s.planVersion), 0);
  if (input.planVersion < latestVersion) {
    return {
      ok: false,
      code: "version_conflict",
      message: "این پلن تغییر کرده است؛ تغییراتت را بازبینی کن",
    };
  }
  // 7. Write.
  const stop: PlanStop = {
    id: stopId(),
    planId: input.planId,
    orderIndex: stops.length,
    title: input.title,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    source: input.source,
    planVersion: input.planVersion,
    createdAt: input.now,
  };
  stopStore().stops.set(stop.id, stop);
  stopStore().byKey.set(key, stop.id);
  return { ok: true, stop, created: true };
}

/**
 * D08 — the success UI is shown ONLY after a successful save. This returns
 * the two labels the UI may show, or null when the save failed.
 */
export function addToPlanSuccessView(
  result: AddToPlanResult,
): { message: string; viewPlanLabel: string; planId: string } | null {
  if (!result.ok) return null;
  return {
    message: "به پلن اضافه شد",
    viewPlanLabel: "مشاهدهٔ پلن",
    planId: result.stop.planId,
  };
}

/**
 * D08 — a minimal private draft when the user has no editable plan yet.
 * Returns the fields the draft must carry so the stop can be added.
 */
export function minimalDraftFor(source: PlanStopSource, title: string): {
  title: string;
  visibility: "private";
  status: "draft";
  joinPolicy: "invite_only";
  priceModel: "free";
  deliveryMode: "onsite";
  source: PlanStopSource;
} {
  return {
    title,
    visibility: "private",
    status: "draft",
    joinPolicy: "invite_only",
    priceModel: "free",
    deliveryMode: "onsite",
    source,
  };
}
