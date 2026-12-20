import { and, desc, eq } from "drizzle-orm";
import { db, passportStamp } from "@planchie/db";
import { Errors } from "@planchie/shared";
import { isDevNoDbMode } from "../dev-mode";
import { getPlan } from "../plan/get-plan.usecase";
import { canEarnStamp, sortStampsNewestFirst } from "./domain";
import { devEarnStamp, devListStamps } from "./dev-store";
import type { DecideResult, PassportStamp, StampDecision, StampTarget } from "./types";

/**
 * Passport use-cases — J4 (ثبت و بازگشت).
 *
 * Non-negotiables encoded here:
 *  - A stamp is only created by an explicit `decision === "earned"` (no
 *    confirmation → zero stamps; skipped/deferred → zero stamps).
 *  - An experience must have ENDED before it can be stamped.
 *  - listStamps returns ONLY the owner's stamps (privacy by default).
 */

/** Own stamps only — never anyone else's passport. */
export async function listStamps(userId: string): Promise<PassportStamp[]> {
  if (isDevNoDbMode()) return sortStampsNewestFirst(devListStamps(userId));

  // Real mode: owner-scoped read from the durable ledger. The (user_id,
  // plan_id) primary key is the de-dup backstop; the read is always filtered
  // by the signed-in owner's id.
  const rows = await db
    .select({
      userId: passportStamp.userId,
      planId: passportStamp.planId,
      world: passportStamp.world,
      earnedAt: passportStamp.earnedAt,
    })
    .from(passportStamp)
    .where(eq(passportStamp.userId, userId))
    .orderBy(desc(passportStamp.earnedAt));

  return rows.map((r) => ({
    userId: r.userId,
    planId: r.planId,
    world: r.world,
    earnedAt: r.earnedAt.toISOString(),
  }));
}

/**
 * The three-option prompt. Only `"earned"` can create a stamp, and only after
 * the experience has ended. Idempotent: a second `"earned"` returns the
 * existing stamp (one stamp per experience) — no duplicate row.
 *
 * Synchronous dev/demo path (the labeled demo experience has no plan row).
 * Real plans go through `decideStampForPlan`, which persists to the DB.
 */
export function decideStamp(
  userId: string,
  target: StampTarget,
  decision: StampDecision,
  now: number,
): DecideResult {
  if (decision === "skipped") {
    return { stamp: null, decision, reason_fa: "بدون مُهر ثبت شد" };
  }
  if (decision === "deferred") {
    return { stamp: null, decision, reason_fa: "بعداً تصمیم می‌گیری" };
  }

  // "earned" — the experience must have ended first.
  if (!canEarnStamp(target.endsAt, now)) {
    return { stamp: null, decision, reason_fa: "این تجربه هنوز تمام نشده است" };
  }

  const stamp: PassportStamp = {
    userId,
    planId: target.planId,
    world: target.world,
    earnedAt: new Date(now).toISOString(),
  };
  const saved = isDevNoDbMode() ? devEarnStamp(stamp) : stamp;
  return { stamp: saved, decision, reason_fa: null };
}

/** Result of deciding a stamp for a REAL plan (PS03). */
export interface DecideForPlanResult extends DecideResult {
  /** True only when THIS call inserted a new stamp row. */
  created: boolean;
}

/**
 * PS03 — decide a stamp for a real plan, server-side.
 *
 * The plan's `endsAt` is read from the server's own plan record (never from
 * the request body), so a client cannot claim an experience has ended. Before
 * the end time an `"earned"` decision is rejected with a reason and no row is
 * written. After the end time, only an explicit `"earned"` writes a stamp.
 *
 * Idempotent: the (user_id, plan_id) primary key is the de-dup backstop, so a
 * concurrent double tap inserts exactly one row and the second call returns
 * the existing stamp with `created: false`.
 */
export async function decideStampForPlan(
  userId: string,
  planId: string,
  decision: StampDecision,
  now: number = Date.now(),
): Promise<DecideForPlanResult> {
  const plan = await getPlan(planId);
  if (!plan) throw Errors.notFound("پلن");

  const target: StampTarget = {
    planId: plan.id,
    world: plan.world,
    endsAt: plan.endsAt ? plan.endsAt.toISOString() : null,
  };

  // Non-earned decisions never touch the ledger.
  if (decision !== "earned") {
    const r = decideStamp(userId, target, decision, now);
    return { ...r, created: false };
  }

  // "earned" — the experience must have ended first (server-side check).
  if (!canEarnStamp(target.endsAt, now)) {
    return {
      stamp: null,
      decision,
      reason_fa: "این تجربه هنوز تمام نشده است",
      created: false,
    };
  }

  if (isDevNoDbMode()) {
    const existed = devListStamps(userId).some((s) => s.planId === planId);
    const stamp = devEarnStamp({
      userId,
      planId,
      world: plan.world,
      earnedAt: new Date(now).toISOString(),
    });
    return { stamp, decision, reason_fa: null, created: !existed };
  }

  // Real mode: insert-if-absent. The (user_id, plan_id) PK is the de-dup
  // backstop — a concurrent double tap inserts exactly one row.
  const inserted = await db
    .insert(passportStamp)
    .values({ userId, planId, world: plan.world, earnedAt: new Date(now) })
    .onConflictDoNothing({ target: [passportStamp.userId, passportStamp.planId] })
    .returning({
      userId: passportStamp.userId,
      planId: passportStamp.planId,
      world: passportStamp.world,
      earnedAt: passportStamp.earnedAt,
    });

  const fresh = inserted[0];
  if (fresh) {
    return {
      stamp: {
        userId: fresh.userId,
        planId: fresh.planId,
        world: fresh.world,
        earnedAt: fresh.earnedAt.toISOString(),
      },
      decision,
      reason_fa: null,
      created: true,
    };
  }

  // Already stamped — return the existing row (idempotent, no duplicate).
  const [existing] = await db
    .select({
      userId: passportStamp.userId,
      planId: passportStamp.planId,
      world: passportStamp.world,
      earnedAt: passportStamp.earnedAt,
    })
    .from(passportStamp)
    .where(and(eq(passportStamp.userId, userId), eq(passportStamp.planId, planId)))
    .limit(1);

  if (!existing) {
    // Extremely unlikely (row vanished between insert and read) — report the
    // conflict honestly rather than inventing a stamp.
    throw Errors.conflict("ثبت مُهر با خطا روبه‌رو شد؛ دوباره تلاش کن");
  }

  return {
    stamp: {
      userId: existing.userId,
      planId: existing.planId,
      world: existing.world,
      earnedAt: existing.earnedAt.toISOString(),
    },
    decision,
    reason_fa: null,
    created: false,
  };
}
