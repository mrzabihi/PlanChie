import { and, eq, inArray, sql } from "drizzle-orm";
import { db, experienceClaim, passportStamp, plan as planTable } from "@planchie/db";
import { Errors } from "@planchie/shared";
import { isDevNoDbMode } from "../dev-mode";
import { devGetPlan, devListPlansByHost } from "../plan/dev-store";
import { getPlan } from "../plan/get-plan.usecase";
import { canEarnStamp } from "./domain";
import { devEarnStamp, devListStamps, devRemoveStamp } from "./dev-store";
import { listStamps } from "./usecase";
import {
  devFindActiveClaim,
  devInsertClaim,
  devListClaimsForUser,
  devUpdateClaim,
  type ClaimSource,
  type ClaimStatus,
  type DevExperienceClaim,
} from "./claim.dev-store";
import type { PassportStamp } from "./types";

/**
 * PS05 — the member's answer to «این تجربه رو انجام دادی؟» and its correction.
 *
 * Rules encoded here (delivery doc §5.2–§5.3):
 *  - Only an explicit `earned` creates a stamp, and only after the experience
 *    has ENDED by the server clock (`canEarnStamp`). Booking, purchase, viewing,
 *    QR scan, or auto-expiry alone never produce a stamp.
 *  - `deferred` is recoverable: the claim is stored as `deferred` and the
 *    prompt shows again on the next load.
 *  - `skipped` («نرفتم») creates NO stamp; if a stamp existed from an earlier
 *    answer it is removed (correction).
 *  - `earned` writes the claim + the stamp in ONE transaction. The partial
 *    unique index `experience_claim_active_uq` and the `passport_stamp` PK
 *    `(user_id, plan_id)` are the de-dup backstops: two clicks or two devices
 *    return the SAME stamp (`created: false` on replay).
 *  - `revoke` («پس گرفتن مهر») marks the claim `revoked` and removes the stamp
 *    in one transaction; stats are recomputed from the durable rows. The
 *    independent magazine memory is NEVER touched.
 *  - Self-declaration alone creates no reward, financial proof, or settlement:
 *    no ledger/order row is written anywhere in this file.
 *  - Owner-scoped: every read/write is filtered by the session's `userId`.
 */

export type ClaimDecision = "earned" | "skipped" | "deferred";

export interface ClaimView {
  id: string;
  planId: string;
  occurrenceId: string | null;
  status: ClaimStatus;
  source: ClaimSource;
  stampVersion: number;
  experienceEndsAt: string | null;
  confirmedAt: string | null;
  revokedAt: string | null;
}

export interface ClaimStats {
  /** Active stamps the member owns (the passport counter). */
  stamps: number;
  earned: number;
  skipped: number;
  deferred: number;
  revoked: number;
}

export interface ClaimResult {
  claim: ClaimView | null;
  stamp: PassportStamp | null;
  decision: ClaimDecision;
  reason_fa: string | null;
  /** True only when THIS call inserted a new stamp row. */
  created: boolean;
  stats: ClaimStats;
}

function toView(c: DevExperienceClaim): ClaimView {
  return {
    id: c.id,
    planId: c.planId,
    occurrenceId: c.occurrenceId,
    status: c.status,
    source: c.source,
    stampVersion: c.stampVersion,
    experienceEndsAt: c.experienceEndsAt,
    confirmedAt: c.confirmedAt,
    revokedAt: c.revokedAt,
  };
}

function validateIds(planId: string, occurrenceId?: string | null): void {
  if (typeof planId !== "string" || planId.trim().length === 0 || planId.length > 200) {
    throw Errors.invalid("شناسهٔ تجربه معتبر نیست");
  }
  if (occurrenceId !== undefined && occurrenceId !== null) {
    if (
      typeof occurrenceId !== "string" ||
      occurrenceId.trim().length === 0 ||
      occurrenceId.length > 200
    ) {
      throw Errors.invalid("شناسهٔ نوبت معتبر نیست");
    }
  }
}

/** Owner-scoped stats recomputed from the durable rows (never from the page). */
export async function getClaimStats(userId: string): Promise<ClaimStats> {
  const stamps = (await listStamps(userId)).length;

  if (isDevNoDbMode()) {
    const claims = devListClaimsForUser(userId);
    return {
      stamps,
      earned: claims.filter((c) => c.status === "earned").length,
      skipped: claims.filter((c) => c.status === "skipped").length,
      deferred: claims.filter((c) => c.status === "deferred").length,
      revoked: claims.filter((c) => c.status === "revoked").length,
    };
  }

  const rows = await db
    .select({ status: experienceClaim.status })
    .from(experienceClaim)
    .where(eq(experienceClaim.userId, userId));
  return {
    stamps,
    earned: rows.filter((r) => r.status === "earned").length,
    skipped: rows.filter((r) => r.status === "skipped").length,
    deferred: rows.filter((r) => r.status === "deferred").length,
    revoked: rows.filter((r) => r.status === "revoked").length,
  };
}

export interface ClaimableExperience {
  planId: string;
  title: string;
  world: string | null;
  endsAt: string;
  /** The member's active claim for this experience, or null (never answered). */
  claim: ClaimView | null;
  /** True when the member currently holds a stamp for this experience. */
  hasStamp: boolean;
}

/**
 * Experiences the member may answer for: ended plans they host or already
 * hold a stamp for. Owner-scoped; never returns another member's plans.
 */
export async function listClaimableExperiences(
  userId: string,
  now: number = Date.now(),
): Promise<ClaimableExperience[]> {
  const stamps = await listStamps(userId);
  const stampPlanIds = new Set(stamps.map((s) => s.planId));

  if (isDevNoDbMode()) {
    const seen = new Set<string>();
    const out: ClaimableExperience[] = [];
    const consider = (planId: string) => {
      if (seen.has(planId)) return;
      seen.add(planId);
      const p = devGetPlan(planId);
      if (!p || p.deletedAt !== null) return;
      if (!canEarnStamp(p.endsAt, now)) return;
      const claim = devFindActiveClaim(userId, planId);
      out.push({
        planId: p.id,
        title: p.title,
        world: p.world,
        endsAt: p.endsAt as string,
        claim: claim ? toView(claim) : null,
        hasStamp: stampPlanIds.has(p.id),
      });
    };
    for (const p of devListPlansByHost(userId)) consider(p.id);
    for (const id of stampPlanIds) consider(id);
    return out.sort((a, b) => Date.parse(b.endsAt) - Date.parse(a.endsAt));
  }

  const endedWhere = and(
    sql`${planTable.deletedAt} IS NULL`,
    sql`${planTable.endsAt} IS NOT NULL`,
    sql`${planTable.endsAt} <= ${new Date(now)}`,
  );
  const cols = {
    id: planTable.id,
    title: planTable.title,
    world: planTable.world,
    endsAt: planTable.endsAt,
  };
  const hosted = await db.select(cols).from(planTable).where(and(endedWhere, eq(planTable.hostId, userId)));
  const stampedIds = [...stampPlanIds];
  const stamped =
    stampedIds.length > 0
      ? await db
          .select(cols)
          .from(planTable)
          .where(and(endedWhere, inArray(planTable.id, stampedIds)))
      : [];
  const byId = new Map<string, (typeof hosted)[number]>();
  for (const r of [...hosted, ...stamped]) byId.set(r.id, r);
  const rows = [...byId.values()];

  const claims = await listClaims(userId);
  const activeByPlan = new Map<string, ClaimView>();
  for (const c of claims) {
    if (c.status !== "revoked" && !activeByPlan.has(c.planId)) activeByPlan.set(c.planId, c);
  }

  return rows
    .filter((r) => r.endsAt !== null)
    .map((r) => ({
      planId: r.id,
      title: r.title,
      world: r.world,
      endsAt: (r.endsAt as Date).toISOString(),
      claim: activeByPlan.get(r.id) ?? null,
      hasStamp: stampPlanIds.has(r.id),
    }))
    .sort((a, b) => Date.parse(b.endsAt) - Date.parse(a.endsAt));
}

/** Owner-scoped claim list (newest first). */
export async function listClaims(userId: string): Promise<ClaimView[]> {
  if (isDevNoDbMode()) return devListClaimsForUser(userId).map(toView);

  const rows = await db
    .select()
    .from(experienceClaim)
    .where(eq(experienceClaim.userId, userId))
    .orderBy(sql`${experienceClaim.updatedAt} DESC`);
  return rows.map((r) => ({
    id: r.id,
    planId: r.planId,
    occurrenceId: r.occurrenceId,
    status: r.status as ClaimStatus,
    source: r.source as ClaimSource,
    stampVersion: r.stampVersion,
    experienceEndsAt: r.experienceEndsAt ? r.experienceEndsAt.toISOString() : null,
    confirmedAt: r.confirmedAt ? r.confirmedAt.toISOString() : null,
    revokedAt: r.revokedAt ? r.revokedAt.toISOString() : null,
  }));
}

/** The active (non-revoked) claim for (user, plan), or null. */
export async function getActiveClaim(
  userId: string,
  planId: string,
): Promise<ClaimView | null> {
  if (isDevNoDbMode()) {
    const c = devFindActiveClaim(userId, planId);
    return c ? toView(c) : null;
  }
  const [row] = await db
    .select()
    .from(experienceClaim)
    .where(
      and(
        eq(experienceClaim.userId, userId),
        eq(experienceClaim.planId, planId),
        sql`${experienceClaim.status} <> 'revoked'`,
      ),
    )
    .limit(1);
  if (!row) return null;
  return {
    id: row.id,
    planId: row.planId,
    occurrenceId: row.occurrenceId,
    status: row.status as ClaimStatus,
    source: row.source as ClaimSource,
    stampVersion: row.stampVersion,
    experienceEndsAt: row.experienceEndsAt ? row.experienceEndsAt.toISOString() : null,
    confirmedAt: row.confirmedAt ? row.confirmedAt.toISOString() : null,
    revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
  };
}

/**
 * Decide the claim for a real plan. `planId` is validated against the server's
 * own plan record; `occurrenceId` (optional) is validated for shape only.
 */
export async function decideExperienceClaim(input: {
  userId: string;
  planId: string;
  occurrenceId?: string | null;
  decision: ClaimDecision;
  now?: number;
}): Promise<ClaimResult> {
  const now = input.now ?? Date.now();
  validateIds(input.planId, input.occurrenceId);

  const plan = await getPlan(input.planId);
  if (!plan) throw Errors.notFound("پلن");

  const endsAtIso = plan.endsAt ? plan.endsAt.toISOString() : null;
  const ended = canEarnStamp(endsAtIso, now);

  // ── Non-earned decisions ────────────────────────────────────────────
  if (input.decision === "deferred") {
    if (isDevNoDbMode()) {
      const existing = devFindActiveClaim(input.userId, input.planId);
      if (existing) {
        devUpdateClaim(existing.id, { status: "deferred", updatedAt: now });
      } else {
        devInsertClaim({
          userId: input.userId,
          planId: input.planId,
          occurrenceId: input.occurrenceId ?? null,
          status: "deferred",
          experienceEndsAt: endsAtIso,
          now,
        });
      }
    } else {
      await db.transaction(async (tx) => {
        const [existing] = await tx
          .select({ id: experienceClaim.id })
          .from(experienceClaim)
          .where(
            and(
              eq(experienceClaim.userId, input.userId),
              eq(experienceClaim.planId, input.planId),
              sql`${experienceClaim.status} <> 'revoked'`,
            ),
          )
          .limit(1);
        if (existing) {
          await tx
            .update(experienceClaim)
            .set({ status: "deferred", updatedAt: new Date(now) })
            .where(eq(experienceClaim.id, existing.id));
        } else {
          await tx.insert(experienceClaim).values({
            userId: input.userId,
            planId: input.planId,
            occurrenceId: input.occurrenceId ?? null,
            status: "deferred",
            experienceEndsAt: plan.endsAt,
            updatedAt: new Date(now),
          });
        }
      });
    }
    return {
      claim: await getActiveClaim(input.userId, input.planId),
      stamp: null,
      decision: "deferred",
      reason_fa: "بعداً تصمیم می‌گیری",
      created: false,
      stats: await getClaimStats(input.userId),
    };
  }

  if (input.decision === "skipped") {
    if (isDevNoDbMode()) {
      const existing = devFindActiveClaim(input.userId, input.planId);
      if (existing) {
        devUpdateClaim(existing.id, { status: "skipped", updatedAt: now });
      } else {
        devInsertClaim({
          userId: input.userId,
          planId: input.planId,
          occurrenceId: input.occurrenceId ?? null,
          status: "skipped",
          experienceEndsAt: endsAtIso,
          now,
        });
      }
      devRemoveStamp(input.userId, input.planId);
    } else {
      await db.transaction(async (tx) => {
        const [existing] = await tx
          .select({ id: experienceClaim.id })
          .from(experienceClaim)
          .where(
            and(
              eq(experienceClaim.userId, input.userId),
              eq(experienceClaim.planId, input.planId),
              sql`${experienceClaim.status} <> 'revoked'`,
            ),
          )
          .limit(1);
        if (existing) {
          await tx
            .update(experienceClaim)
            .set({ status: "skipped", updatedAt: new Date(now) })
            .where(eq(experienceClaim.id, existing.id));
        } else {
          await tx.insert(experienceClaim).values({
            userId: input.userId,
            planId: input.planId,
            occurrenceId: input.occurrenceId ?? null,
            status: "skipped",
            experienceEndsAt: plan.endsAt,
            updatedAt: new Date(now),
          });
        }
        await tx
          .delete(passportStamp)
          .where(
            and(
              eq(passportStamp.userId, input.userId),
              eq(passportStamp.planId, input.planId),
            ),
          );
      });
    }
    return {
      claim: await getActiveClaim(input.userId, input.planId),
      stamp: null,
      decision: "skipped",
      reason_fa: "بدون مُهر ثبت شد",
      created: false,
      stats: await getClaimStats(input.userId),
    };
  }

  // ── "earned" — the experience must have ended (server clock) ────────
  if (!ended) {
    return {
      claim: await getActiveClaim(input.userId, input.planId),
      stamp: null,
      decision: "earned",
      reason_fa: "این تجربه هنوز تمام نشده است",
      created: false,
      stats: await getClaimStats(input.userId),
    };
  }

  if (isDevNoDbMode()) {
    const existing = devFindActiveClaim(input.userId, input.planId);
    if (existing) {
      devUpdateClaim(existing.id, {
        status: "earned",
        confirmedAt: new Date(now).toISOString(),
        experienceEndsAt: endsAtIso,
        updatedAt: now,
      });
    } else {
      devInsertClaim({
        userId: input.userId,
        planId: input.planId,
        occurrenceId: input.occurrenceId ?? null,
        status: "earned",
        experienceEndsAt: endsAtIso,
        confirmedAt: new Date(now).toISOString(),
        now,
      });
    }
    const existed = devListStamps(input.userId).some((s) => s.planId === input.planId);
    const stamp = devEarnStamp({
      userId: input.userId,
      planId: input.planId,
      world: plan.world,
      earnedAt: new Date(now).toISOString(),
    });
    return {
      claim: await getActiveClaim(input.userId, input.planId),
      stamp,
      decision: "earned",
      reason_fa: null,
      created: !existed,
      stats: await getClaimStats(input.userId),
    };
  }

  // Real mode: claim + stamp in ONE transaction.
  const result = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: experienceClaim.id })
      .from(experienceClaim)
      .where(
        and(
          eq(experienceClaim.userId, input.userId),
          eq(experienceClaim.planId, input.planId),
          sql`${experienceClaim.status} <> 'revoked'`,
        ),
      )
      .limit(1);

    if (existing) {
      await tx
        .update(experienceClaim)
        .set({
          status: "earned",
          confirmedAt: new Date(now),
          experienceEndsAt: plan.endsAt,
          updatedAt: new Date(now),
        })
        .where(eq(experienceClaim.id, existing.id));
    } else {
      await tx.insert(experienceClaim).values({
        userId: input.userId,
        planId: input.planId,
        occurrenceId: input.occurrenceId ?? null,
        status: "earned",
        experienceEndsAt: plan.endsAt,
        confirmedAt: new Date(now),
        updatedAt: new Date(now),
      });
    }

    const inserted = await tx
      .insert(passportStamp)
      .values({
        userId: input.userId,
        planId: input.planId,
        world: plan.world,
        earnedAt: new Date(now),
      })
      .onConflictDoNothing({ target: [passportStamp.userId, passportStamp.planId] })
      .returning({
        userId: passportStamp.userId,
        planId: passportStamp.planId,
        world: passportStamp.world,
        earnedAt: passportStamp.earnedAt,
      });

    let stampRow = inserted[0];
    let created = Boolean(stampRow);
    if (!stampRow) {
      const [row] = await tx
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
      if (!row) throw Errors.conflict("ثبت مُهر با خطا روبه‌رو شد؛ دوباره تلاش کن");
      stampRow = row;
      created = false;
    }

    return {
      stamp: {
        userId: stampRow.userId,
        planId: stampRow.planId,
        world: stampRow.world,
        earnedAt: stampRow.earnedAt.toISOString(),
      } satisfies PassportStamp,
      created,
    };
  });

  return {
    claim: await getActiveClaim(input.userId, input.planId),
    stamp: result.stamp,
    decision: "earned",
    reason_fa: null,
    created: result.created,
    stats: await getClaimStats(input.userId),
  };
}

/**
 * Revoke («پس گرفتن مهر») — marks the active claim `revoked` and removes the
 * stamp in ONE transaction. Stats are recomputed from the durable rows. The
 * independent magazine memory is never touched.
 */
export async function revokeExperienceClaim(input: {
  userId: string;
  planId: string;
  now?: number;
}): Promise<ClaimResult> {
  const now = input.now ?? Date.now();
  validateIds(input.planId);

  if (isDevNoDbMode()) {
    const existing = devFindActiveClaim(input.userId, input.planId);
    if (!existing || existing.status !== "earned") {
      throw Errors.invalid("مُهری برای پس گرفتن وجود ندارد");
    }
    devUpdateClaim(existing.id, {
      status: "revoked",
      revokedAt: new Date(now).toISOString(),
      updatedAt: now,
    });
    devRemoveStamp(input.userId, input.planId);
    return {
      claim: null,
      stamp: null,
      decision: "earned",
      reason_fa: "مُهر پس گرفته شد",
      created: false,
      stats: await getClaimStats(input.userId),
    };
  }

  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: experienceClaim.id, status: experienceClaim.status })
      .from(experienceClaim)
      .where(
        and(
          eq(experienceClaim.userId, input.userId),
          eq(experienceClaim.planId, input.planId),
          sql`${experienceClaim.status} <> 'revoked'`,
        ),
      )
      .limit(1);
    if (!existing || existing.status !== "earned") {
      throw Errors.invalid("مُهری برای پس گرفتن وجود ندارد");
    }
    await tx
      .update(experienceClaim)
      .set({
        status: "revoked",
        revokedAt: new Date(now),
        updatedAt: new Date(now),
      })
      .where(eq(experienceClaim.id, existing.id));
    await tx
      .delete(passportStamp)
      .where(
        and(
          eq(passportStamp.userId, input.userId),
          eq(passportStamp.planId, input.planId),
        ),
      );
  });

  return {
    claim: null,
    stamp: null,
    decision: "earned",
    reason_fa: "مُهر پس گرفته شد",
    created: false,
    stats: await getClaimStats(input.userId),
  };
}
