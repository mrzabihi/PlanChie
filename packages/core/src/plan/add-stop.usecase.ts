import { and, eq, isNull, sql } from "drizzle-orm";
import { db, occurrence as occurrenceTable, planStop as planStopTable } from "@planchie/db";
import { Errors } from "@planchie/shared";
import { isDevPlanMode } from "./dev-store";
import { getPlan } from "./get-plan.usecase";
import {
  addStopToPlan,
  devListStops,
  type AddToPlanErrorCode,
  type PlanStop,
  type PlanStopSource,
} from "../discovery/add-to-plan";

/**
 * D08 — add-to-plan server use-case.
 *
 * The pure `addStopToPlan` rule trusts its caller for identity and plan state.
 * This wrapper is the trust boundary: it loads the plan server-side, derives
 * hostId / status / session state from the database (never from the request),
 * then delegates to the pure rule and maps its error codes to AppError.
 *
 * It never buys a ticket, takes capacity, invites anyone, or creates an order.
 */

export interface AddStopRequest {
  /** The session user — never taken from the request body. */
  userId: string;
  planId: string;
  /** The plan version the card was opened with (optimistic check). */
  planVersion: number;
  source: PlanStopSource;
  title: string;
  startsAt: string | null;
  endsAt: string | null;
  /** The session start the card showed, for change detection. */
  expectedSessionStartsAt?: string | null;
  now?: number;
}

export interface AddStopResponse {
  stop: PlanStop;
  created: boolean;
}

function toAppError(code: AddToPlanErrorCode, message: string): Error {
  switch (code) {
    case "forbidden":
      return Errors.forbidden(message);
    case "plan_not_editable":
    case "session_cancelled":
    case "session_changed":
    case "version_conflict":
      return Errors.conflict(message);
    case "invalid":
      return Errors.invalid(message);
  }
}

/** D08 — list the stops of a plan. Only the plan's host may read them. */
export async function listPlanStops(input: {
  userId: string;
  planId: string;
}): Promise<PlanStop[]> {
  const plan = await getPlan(input.planId);
  if (!plan) throw Errors.notFound("پلن");
  if (plan.hostId !== input.userId) {
    throw Errors.forbidden("فقط میزبان می‌تواند توقف‌های این پلن را ببیند");
  }

  if (isDevPlanMode()) {
    return devListStops(input.planId);
  }

  const rows = await db
    .select()
    .from(planStopTable)
    .where(eq(planStopTable.planId, input.planId))
    .orderBy(planStopTable.orderIndex);

  return rows.map((r) => ({
    id: r.id,
    planId: r.planId,
    orderIndex: r.orderIndex,
    title: r.title,
    startsAt: r.startsAt ? r.startsAt.toISOString() : null,
    endsAt: null,
    source: {
      kind: (r.sourceKind ?? "plan") as PlanStopSource["kind"],
      id: r.sourceId ?? "",
      occurrenceId: r.occurrenceId,
      venueId: r.venueId,
    },
    planVersion: r.planVersion ?? 0,
    createdAt: Date.now(),
  }));
}

/**
 * D08 — add a discovery record as a stop on one of the caller's editable plans.
 *
 * Re-verifies permission, plan editability, session validity and the plan
 * version at write time; idempotent on (plan, source kind, source id,
 * occurrence) so a double click or retry never creates a duplicate.
 */
export async function addStop(input: AddStopRequest): Promise<AddStopResponse> {
  const now = input.now ?? Date.now();
  const plan = await getPlan(input.planId);
  if (!plan) throw Errors.notFound("پلن");

  // Session state: from the occurrence when the source names one, else the
  // plan's own schedule (the legacy single-occurrence fast path).
  let sessionStatus: string | null = plan.status === "cancelled" ? "cancelled" : "scheduled";
  let sessionStartsAt: string | null = plan.startsAt ? plan.startsAt.toISOString() : null;

  if (input.source.occurrenceId) {
    if (isDevPlanMode()) {
      // No occurrence dev store: the plan's own schedule is the session.
      sessionStatus = plan.status === "cancelled" ? "cancelled" : "scheduled";
      sessionStartsAt = plan.startsAt ? plan.startsAt.toISOString() : null;
    } else {
      const [occ] = await db
        .select({
          status: occurrenceTable.status,
          startsAt: occurrenceTable.startsAt,
        })
        .from(occurrenceTable)
        .where(
          and(
            eq(occurrenceTable.id, input.source.occurrenceId),
            eq(occurrenceTable.planId, input.planId),
            isNull(occurrenceTable.deletedAt),
          ),
        )
        .limit(1);
      if (!occ) throw Errors.notFound("سانس");
      sessionStatus = occ.status;
      sessionStartsAt = occ.startsAt ? occ.startsAt.toISOString() : null;
    }
  }

  const result = addStopToPlan({
    planId: input.planId,
    planVersion: input.planVersion,
    source: input.source,
    title: input.title,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    userId: input.userId,
    hostId: plan.hostId,
    planStatus: plan.status,
    sessionStatus,
    sessionStartsAt,
    expectedSessionStartsAt: input.expectedSessionStartsAt ?? null,
    now,
  });

  if (!result.ok) {
    throw toAppError(result.code, result.message);
  }

  // ── Dev (no DB) path: the pure rule already wrote to the dev store ──
  if (isDevPlanMode()) {
    return { stop: result.stop, created: result.created };
  }

  // ── Real DB path ────────────────────────────────────────────────────
  // The pure rule's dev-store idempotency/version checks do not apply to the
  // DB; re-check against the persisted stops inside a transaction so two
  // concurrent requests serialize on the unique index.
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(planStopTable)
      .where(
        and(
          eq(planStopTable.planId, input.planId),
          eq(planStopTable.sourceKind, input.source.kind),
          eq(planStopTable.sourceId, input.source.id),
          input.source.occurrenceId === null
            ? isNull(planStopTable.occurrenceId)
            : eq(planStopTable.occurrenceId, input.source.occurrenceId),
        ),
      )
      .limit(1);

    if (existing) {
      return {
        stop: {
          id: existing.id,
          planId: existing.planId,
          orderIndex: existing.orderIndex,
          title: existing.title,
          startsAt: existing.startsAt ? existing.startsAt.toISOString() : null,
          endsAt: null,
          source: {
            kind: (existing.sourceKind ?? "plan") as PlanStopSource["kind"],
            id: existing.sourceId ?? "",
            occurrenceId: existing.occurrenceId,
            venueId: existing.venueId,
          },
          planVersion: existing.planVersion ?? 0,
          createdAt: now,
        },
        created: false,
      };
    }

    const [agg] = await tx
      .select({
        count: sql<number>`count(*)::int`,
        maxVersion: sql<number>`coalesce(max(${planStopTable.planVersion}), 0)::int`,
      })
      .from(planStopTable)
      .where(eq(planStopTable.planId, input.planId));

    const latestVersion = agg?.maxVersion ?? 0;
    if (input.planVersion < latestVersion) {
      throw Errors.conflict("این پلن تغییر کرده است؛ تغییراتت را بازبینی کن");
    }

    const startsAtDate = input.startsAt ? new Date(input.startsAt) : null;
    const endsAtDate = input.endsAt ? new Date(input.endsAt) : null;
    const durationMinutes =
      startsAtDate && endsAtDate && Number.isFinite(startsAtDate.getTime()) && Number.isFinite(endsAtDate.getTime())
        ? Math.max(0, Math.round((endsAtDate.getTime() - startsAtDate.getTime()) / 60_000))
        : null;

    const inserted = await tx
      .insert(planStopTable)
      .values({
        planId: input.planId,
        orderIndex: agg?.count ?? 0,
        title: input.title,
        startsAt: startsAtDate,
        durationMinutes,
        sourceKind: input.source.kind,
        sourceId: input.source.id,
        occurrenceId: input.source.occurrenceId,
        venueId: input.source.venueId,
        planVersion: input.planVersion,
      })
      .onConflictDoNothing()
      .returning();

    const row = inserted[0];
    if (!row) {
      // A concurrent request won the unique index — return its row.
      const [winner] = await tx
        .select()
        .from(planStopTable)
        .where(
          and(
            eq(planStopTable.planId, input.planId),
            eq(planStopTable.sourceKind, input.source.kind),
            eq(planStopTable.sourceId, input.source.id),
            input.source.occurrenceId === null
              ? isNull(planStopTable.occurrenceId)
              : eq(planStopTable.occurrenceId, input.source.occurrenceId),
          ),
        )
        .limit(1);
      if (!winner) throw Errors.conflict("ثبت توقف با خطا روبه‌رو شد؛ دوباره تلاش کن");
      return {
        stop: {
          id: winner.id,
          planId: winner.planId,
          orderIndex: winner.orderIndex,
          title: winner.title,
          startsAt: winner.startsAt ? winner.startsAt.toISOString() : null,
          endsAt: null,
          source: {
            kind: (winner.sourceKind ?? "plan") as PlanStopSource["kind"],
            id: winner.sourceId ?? "",
            occurrenceId: winner.occurrenceId,
            venueId: winner.venueId,
          },
          planVersion: winner.planVersion ?? 0,
          createdAt: now,
        },
        created: false,
      };
    }

    return {
      stop: {
        id: row.id,
        planId: row.planId,
        orderIndex: row.orderIndex,
        title: row.title,
        startsAt: row.startsAt ? row.startsAt.toISOString() : null,
        endsAt: null,
        source: {
          kind: (row.sourceKind ?? "plan") as PlanStopSource["kind"],
          id: row.sourceId ?? "",
          occurrenceId: row.occurrenceId,
          venueId: row.venueId,
        },
        planVersion: row.planVersion ?? 0,
        createdAt: now,
      },
      created: true,
    };
  });
}
