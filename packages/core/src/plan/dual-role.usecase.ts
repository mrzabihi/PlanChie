import { and, eq, sql } from "drizzle-orm";
import { db, plan as planTable, planMembership, passportStamp } from "@planchie/db";
import { Errors } from "@planchie/shared";
import { isDevNoDbMode } from "../dev-mode";
import { canEarnStamp } from "../passport/domain";
import { devEarnStamp } from "../passport/dev-store";
import type { PassportStamp } from "../passport/types";
import { devUpdatePlan } from "./dev-store";
import { getPlan } from "./get-plan.usecase";
import {
  devFindActiveMembership,
  devInsertMembership,
  type MembershipRole,
} from "./membership.dev-store";

/**
 * PS04 — dual-role participation (host + participant on the same plan).
 *
 * A host who also attended their own experience confirms it once. In one
 * server-authoritative operation we:
 *  - record BOTH roles (host + participant) idempotently — the partial unique
 *    index `membership_one_active` is now on (plan_id, user_id, role), so the
 *    two roles coexist while a duplicate of the SAME role is rejected;
 *  - issue exactly ONE stamp — `passport_stamp` PK (user_id, plan_id) is the
 *    de-dup backstop, so two devices / two clicks return the same stamp;
 *  - bump the capacity counter `plan.seats_taken` exactly ONCE — the plan row
 *    is locked FOR UPDATE and the bump only happens when the participant
 *    membership is newly inserted;
 *  - create NO financial effect — self-declaration alone never creates a
 *    reward, financial proof, or settlement (delivery doc §5.3). A repeat
 *    request therefore also creates no ledger entry or order.
 *
 * Authorization: only the plan's own host may confirm their dual-role
 * participation, and only after the experience has ended (server clock).
 */

export interface DualRoleResult {
  planId: string;
  userId: string;
  /** Both roles recorded for this (plan, user). */
  roles: MembershipRole[];
  /** The single stamp for (user, plan) — same id on every replay. */
  stamp: PassportStamp;
  /** True only when THIS call created the participant row + bumped the counter. */
  created: boolean;
  /** `plan.seats_taken` after the call. */
  seatsTaken: number;
}

const DUAL_ROLE_REASON = "dual-role host participation";

export async function confirmDualRoleParticipation(input: {
  userId: string;
  planId: string;
  now?: number;
}): Promise<DualRoleResult> {
  const now = input.now ?? Date.now();
  const plan = await getPlan(input.planId);
  if (!plan) throw Errors.notFound("پلن");
  if (plan.hostId !== input.userId) {
    throw Errors.forbidden("فقط میزبان همین پلن می‌تواند نقش دوگانه را ثبت کند");
  }
  if (!canEarnStamp(plan.endsAt ? plan.endsAt.toISOString() : null, now)) {
    throw Errors.invalid("این تجربه هنوز تمام نشده است");
  }

  // ── Dev (no DB) path ────────────────────────────────────────────────
  if (isDevNoDbMode()) {
    const existingParticipant = devFindActiveMembership(
      input.planId,
      input.userId,
      "participant",
    );
    const existingHost = devFindActiveMembership(input.planId, input.userId, "host");

    let created = false;
    let seatsTaken = plan.seatsTaken;

    if (!existingParticipant) {
      if (plan.capacity !== null && plan.seatsTaken >= plan.capacity) {
        throw Errors.capacityFull();
      }
      devInsertMembership({
        planId: input.planId,
        userId: input.userId,
        role: "participant",
        status: "confirmed",
        source: "comped",
        compedReason: DUAL_ROLE_REASON,
      });
      seatsTaken = plan.seatsTaken + 1;
      devUpdatePlan(input.planId, { seatsTaken });
      created = true;
    }

    if (!existingHost) {
      devInsertMembership({
        planId: input.planId,
        userId: input.userId,
        role: "host",
        status: "confirmed",
        source: "comped",
        compedReason: DUAL_ROLE_REASON,
      });
    }

    const stamp = devEarnStamp({
      userId: input.userId,
      planId: input.planId,
      world: plan.world,
      earnedAt: new Date(now).toISOString(),
    });

    return {
      planId: input.planId,
      userId: input.userId,
      roles: ["host", "participant"],
      stamp,
      created,
      seatsTaken,
    };
  }

  // ── Real DB path ────────────────────────────────────────────────────
  // Lock the plan row FOR UPDATE so concurrent requests serialize: the second
  // waits, then sees the first's committed participant row and becomes a
  // replay (no second seat bump, no second stamp).
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({
        id: planTable.id,
        hostId: planTable.hostId,
        world: planTable.world,
        capacity: planTable.capacity,
        seatsTaken: planTable.seatsTaken,
        endsAt: planTable.endsAt,
        deletedAt: planTable.deletedAt,
      })
      .from(planTable)
      .where(eq(planTable.id, input.planId))
      .for("update");

    if (!row || row.deletedAt !== null) throw Errors.notFound("پلن");
    if (row.hostId !== input.userId) {
      throw Errors.forbidden("فقط میزبان همین پلن می‌تواند نقش دوگانه را ثبت کند");
    }
    if (!canEarnStamp(row.endsAt ? row.endsAt.toISOString() : null, now)) {
      throw Errors.invalid("این تجربه هنوز تمام نشده است");
    }

    // Replay check: an active participant membership already exists.
    const [existingParticipant] = await tx
      .select({ id: planMembership.id })
      .from(planMembership)
      .where(
        and(
          eq(planMembership.planId, input.planId),
          eq(planMembership.userId, input.userId),
          eq(planMembership.role, "participant"),
          sql`${planMembership.status} NOT IN ('cancelled','refunded','rejected','withdrawn','expired')`,
        ),
      )
      .limit(1);

    let created = false;
    let seatsTaken = row.seatsTaken;

    if (!existingParticipant) {
      if (row.capacity !== null && row.seatsTaken >= row.capacity) {
        throw Errors.capacityFull();
      }
      const inserted = await tx
        .insert(planMembership)
        .values({
          planId: input.planId,
          userId: input.userId,
          role: "participant",
          status: "confirmed",
          source: "comped",
          compedReason: DUAL_ROLE_REASON,
        })
        .onConflictDoNothing()
        .returning({ id: planMembership.id });

      if (inserted.length > 0) {
        created = true;
        seatsTaken = row.seatsTaken + 1;
        await tx
          .update(planTable)
          .set({ seatsTaken })
          .where(eq(planTable.id, input.planId));
      }
    }

    // Host role — idempotent (partial unique index on (plan, user, role)).
    await tx
      .insert(planMembership)
      .values({
        planId: input.planId,
        userId: input.userId,
        role: "host",
        status: "confirmed",
        source: "comped",
        compedReason: DUAL_ROLE_REASON,
      })
      .onConflictDoNothing();

    // Stamp — idempotent on the (user_id, plan_id) primary key.
    const stampRows = await tx
      .insert(passportStamp)
      .values({
        userId: input.userId,
        planId: input.planId,
        world: row.world,
        earnedAt: new Date(now),
      })
      .onConflictDoNothing({ target: [passportStamp.userId, passportStamp.planId] })
      .returning({
        userId: passportStamp.userId,
        planId: passportStamp.planId,
        world: passportStamp.world,
        earnedAt: passportStamp.earnedAt,
      });

    let stampRow = stampRows[0];
    if (!stampRow) {
      const [existing] = await tx
        .select({
          userId: passportStamp.userId,
          planId: passportStamp.planId,
          world: passportStamp.world,
          earnedAt: passportStamp.earnedAt,
        })
        .from(passportStamp)
        .where(
          and(
            eq(passportStamp.userId, input.userId),
            eq(passportStamp.planId, input.planId),
          ),
        )
        .limit(1);
      if (!existing) {
        throw Errors.conflict("ثبت مُهر با خطا روبه‌رو شد؛ دوباره تلاش کن");
      }
      stampRow = existing;
    }

    return {
      planId: input.planId,
      userId: input.userId,
      roles: ["host", "participant"],
      stamp: {
        userId: stampRow.userId,
        planId: stampRow.planId,
        world: stampRow.world,
        earnedAt: stampRow.earnedAt.toISOString(),
      },
      created,
      seatsTaken,
    };
  });
}
