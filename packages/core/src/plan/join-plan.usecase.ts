import { and, eq, sql } from "drizzle-orm";
import { db, plan as planTable, planMembership } from "@planchie/db";
import { Errors } from "@planchie/shared";
import { isDevNoDbMode } from "../dev-mode";
import { Occurrence } from "../occurrence/occurrence.entity";
import { decideAdmission, type JoinRequestStatus } from "../occurrence/occurrence.domain";
import type { JoinPolicy } from "@planchie/db";
import type { ViewerRelation } from "../discovery/decision-card";
import { devUpdatePlan } from "./dev-store";
import { getPlan } from "./get-plan.usecase";
import {
  devFindActiveMembership,
  devInsertMembership,
} from "./membership.dev-store";

/**
 * D07 — join / request membership from discovery (G-49, G-50).
 *
 * Server-authoritative admission:
 *  - the plan's join_policy drives direct join vs pending request vs invite;
 *  - capacity is checked with the pure `decideAdmission` rule and the seat
 *    counter is bumped atomically (row lock + conditional update) so two
 *    concurrent joins can never oversell;
 *  - a duplicate join is idempotent (returns the existing membership);
 *  - a paid plan is NOT finalized here — payment is a separate, verified flow
 *    (non-negotiable #8). The caller gets PAYMENT_REQUIRED and no membership.
 *  - login never auto-finalizes: this endpoint is only called by an explicit
 *    user action after they are signed in.
 */

export type JoinOutcome = "joined" | "requested" | "already";

export interface JoinResult {
  planId: string;
  userId: string;
  outcome: JoinOutcome;
  /** The viewer's relation after the call (for the decision card). */
  relation: ViewerRelation;
  /** `plan.seats_taken` after the call (unchanged for a request). */
  seatsTaken: number;
}

/** Derive the viewer's relation to a plan from the persisted membership. */
export async function getViewerRelation(
  planId: string,
  userId: string | null,
): Promise<ViewerRelation> {
  if (!userId) return "guest";
  const plan = await getPlan(planId);
  if (!plan) return "none";
  if (plan.status === "cancelled") return "cancelled";
  if (plan.status === "completed") return "ended";

  if (isDevNoDbMode()) {
    const m = devFindActiveMembership(planId, userId, "participant");
    if (!m) return "none";
    if (m.status === "requested") return "request_sent";
    if (m.status === "attended" || m.status === "checked_in") return "completed";
    return "member";
  }

  const [row] = await db
    .select({ status: planMembership.status })
    .from(planMembership)
    .where(
      and(
        eq(planMembership.planId, planId),
        eq(planMembership.userId, userId),
        eq(planMembership.role, "participant"),
        sql`${planMembership.status} NOT IN ('cancelled','refunded','rejected','withdrawn','expired')`,
      ),
    )
    .limit(1);
  if (!row) return "none";
  if (row.status === "requested") return "request_sent";
  if (row.status === "attended" || row.status === "checked_in") return "completed";
  return "member";
}

export async function joinPlan(input: {
  userId: string;
  planId: string;
  now?: number;
}): Promise<JoinResult> {
  const now = input.now ?? Date.now();
  const plan = await getPlan(input.planId);
  if (!plan) throw Errors.notFound("پلن");

  if (plan.hostId === input.userId) {
    throw Errors.invalid("تو میزبان این پلن هستی");
  }
  if (plan.status === "cancelled") throw Errors.conflict("این پلن لغو شده است");
  if (plan.status === "completed") throw Errors.conflict("این پلن برگزار شده است");
  if (!["published", "full", "in_progress"].includes(plan.status)) {
    throw Errors.invalid("این پلن هنوز برای پیوستن باز نیست");
  }
  if (plan.joinPolicy === "invite_only") {
    throw Errors.forbidden("پیوستن به این پلن فقط با دعوت‌نامه ممکن است");
  }
  // Paid membership requires a server-verified payment (non-negotiable #8).
  // This endpoint never creates a paid membership without one.
  if (plan.priceModel === "paid") {
    throw Errors.paymentRequired();
  }

  const occ = Occurrence.fromPersistence({
    id: `plan:${plan.id}`,
    planId: plan.id,
    status:
      plan.status === "full"
        ? "full"
        : plan.status === "in_progress"
          ? "in_progress"
          : "open",
    timezone: plan.timezone,
    startsAt: plan.startsAt,
    endsAt: plan.endsAt,
    capacity: plan.capacity,
    seatsTaken: plan.seatsTaken,
  });

  const existing = await getViewerRelation(plan.id, input.userId);
  const existingStatus: JoinRequestStatus =
    existing === "request_sent"
      ? "pending"
      : existing === "member" || existing === "completed"
        ? "approved"
        : "none";

  const decision = decideAdmission(occ, plan.joinPolicy as JoinPolicy, existingStatus, new Date(now));
  if (decision.kind === "already") {
    return {
      planId: plan.id,
      userId: input.userId,
      outcome: "already",
      relation: existing,
      seatsTaken: plan.seatsTaken,
    };
  }
  if (decision.kind === "closed") throw Errors.conflict("این پلن دیگر قابل پیوستن نیست");
  if (decision.kind === "full") throw Errors.capacityFull();
  if (decision.kind === "invite_required") {
    throw Errors.forbidden("پیوستن به این پلن فقط با دعوت‌نامه ممکن است");
  }

  const wantsRequest = decision.kind === "request";

  // ── Dev (no DB) path ────────────────────────────────────────────────
  if (isDevNoDbMode()) {
    if (wantsRequest) {
      devInsertMembership({
        planId: plan.id,
        userId: input.userId,
        role: "participant",
        status: "requested",
        source: "approval",
      });
      return {
        planId: plan.id,
        userId: input.userId,
        outcome: "requested",
        relation: "request_sent",
        seatsTaken: plan.seatsTaken,
      };
    }
    if (plan.capacity !== null && plan.seatsTaken >= plan.capacity) {
      throw Errors.capacityFull();
    }
    devInsertMembership({
      planId: plan.id,
      userId: input.userId,
      role: "participant",
      status: "confirmed",
      source: "open",
    });
    const seatsTaken = plan.seatsTaken + 1;
    devUpdatePlan(plan.id, { seatsTaken });
    return {
      planId: plan.id,
      userId: input.userId,
      outcome: "joined",
      relation: "member",
      seatsTaken,
    };
  }

  // ── Real DB path ────────────────────────────────────────────────────
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({
        id: planTable.id,
        capacity: planTable.capacity,
        seatsTaken: planTable.seatsTaken,
        status: planTable.status,
        deletedAt: planTable.deletedAt,
      })
      .from(planTable)
      .where(eq(planTable.id, plan.id))
      .for("update");

    if (!row || row.deletedAt !== null) throw Errors.notFound("پلن");
    if (!["published", "full", "in_progress"].includes(row.status)) {
      throw Errors.invalid("این پلن هنوز برای پیوستن باز نیست");
    }

    const [existingRow] = await tx
      .select({ id: planMembership.id, status: planMembership.status })
      .from(planMembership)
      .where(
        and(
          eq(planMembership.planId, plan.id),
          eq(planMembership.userId, input.userId),
          eq(planMembership.role, "participant"),
          sql`${planMembership.status} NOT IN ('cancelled','refunded','rejected','withdrawn','expired')`,
        ),
      )
      .limit(1);

    if (existingRow) {
      return {
        planId: plan.id,
        userId: input.userId,
        outcome: "already" as const,
        relation: (existingRow.status === "requested"
          ? "request_sent"
          : existingRow.status === "attended" || existingRow.status === "checked_in"
            ? "completed"
            : "member") as ViewerRelation,
        seatsTaken: row.seatsTaken,
      };
    }

    if (wantsRequest) {
      await tx.insert(planMembership).values({
        planId: plan.id,
        userId: input.userId,
        role: "participant",
        status: "requested",
        source: "approval",
      });
      return {
        planId: plan.id,
        userId: input.userId,
        outcome: "requested" as const,
        relation: "request_sent" as ViewerRelation,
        seatsTaken: row.seatsTaken,
      };
    }

    if (row.capacity !== null && row.seatsTaken >= row.capacity) {
      throw Errors.capacityFull();
    }

    const inserted = await tx
      .insert(planMembership)
      .values({
        planId: plan.id,
        userId: input.userId,
        role: "participant",
        status: "confirmed",
        source: "open",
      })
      .onConflictDoNothing()
      .returning({ id: planMembership.id });

    if (inserted.length === 0) {
      return {
        planId: plan.id,
        userId: input.userId,
        outcome: "already" as const,
        relation: "member" as ViewerRelation,
        seatsTaken: row.seatsTaken,
      };
    }

    const seatsTaken = row.seatsTaken + 1;
    await tx
      .update(planTable)
      .set({ seatsTaken })
      .where(eq(planTable.id, plan.id));

    return {
      planId: plan.id,
      userId: input.userId,
      outcome: "joined" as const,
      relation: "member" as ViewerRelation,
      seatsTaken,
    };
  });
}
