"use server";

import { revalidatePath } from "next/cache";
import {
  decideExperienceClaim,
  decideStamp,
  getClaimStats,
  listStamps,
  revokeExperienceClaim,
  type ClaimDecision,
  type ClaimStats,
} from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { demoStampable } from "@/lib/passport/stamp-meta";

export type StampDecision = "earned" | "skipped" | "deferred";

export interface StampActionState {
  ok: boolean;
  reason_fa: string | null;
  /** Total stamps the user owns after the action (for the book's counter). */
  count: number;
  earnedNow: boolean;
}

/**
 * The three-option prompt for the demo experience, wired to the real use-case
 * (`decideStamp`) so the idempotency / ended-only / no-confirmation rules hold
 * end-to-end, not just in the unit tests.
 */
export async function stampDemoAction(decision: StampDecision): Promise<StampActionState> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, reason_fa: "ابتدا وارد شو", count: 0, earnedNow: false };
  }

  const target = demoStampable();
  const result = decideStamp(
    user.userId,
    { planId: target.id, world: target.world, endsAt: target.endsAt },
    decision,
    Date.now(),
  );

  revalidatePath("/passport");

  return {
    ok: true,
    reason_fa: result.reason_fa,
    count: (await listStamps(user.userId)).length,
    earnedNow: result.stamp !== null,
  };
}

export interface ClaimActionState {
  ok: boolean;
  reason_fa: string | null;
  /** True only when THIS call created a new stamp. */
  created: boolean;
  /** Recomputed stats after the action (never from the page). */
  stats: ClaimStats;
}

/**
 * PS05 — the member's answer to «این تجربه رو انجام دادی؟» for a real plan.
 * Owner comes from the session; the plan's end time is read server-side.
 */
export async function claimExperienceAction(
  planId: string,
  decision: ClaimDecision,
): Promise<ClaimActionState> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false,
      reason_fa: "ابتدا وارد شو",
      created: false,
      stats: { stamps: 0, earned: 0, skipped: 0, deferred: 0, revoked: 0 },
    };
  }

  try {
    const result = await decideExperienceClaim({
      userId: user.userId,
      planId,
      decision,
      now: Date.now(),
    });
    revalidatePath("/passport");
    return {
      ok: true,
      reason_fa: result.reason_fa,
      created: result.created,
      stats: result.stats,
    };
  } catch {
    return {
      ok: false,
      reason_fa: "ثبت پاسخ با خطا روبه‌رو شد؛ دوباره تلاش کن",
      created: false,
      stats: await getClaimStats(user.userId),
    };
  }
}

/** PS05 — «پس گرفتن مهر»: revoke the stamp, keep the independent memory. */
export async function revokeClaimAction(planId: string): Promise<ClaimActionState> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false,
      reason_fa: "ابتدا وارد شو",
      created: false,
      stats: { stamps: 0, earned: 0, skipped: 0, deferred: 0, revoked: 0 },
    };
  }

  try {
    const result = await revokeExperienceClaim({
      userId: user.userId,
      planId,
      now: Date.now(),
    });
    revalidatePath("/passport");
    return {
      ok: true,
      reason_fa: result.reason_fa,
      created: false,
      stats: result.stats,
    };
  } catch {
    return {
      ok: false,
      reason_fa: "پس گرفتن مُهر با خطا روبه‌رو شد؛ دوباره تلاش کن",
      created: false,
      stats: await getClaimStats(user.userId),
    };
  }
}
