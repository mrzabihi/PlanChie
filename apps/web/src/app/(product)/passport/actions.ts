"use server";

import { revalidatePath } from "next/cache";
import { decideStamp, listStamps } from "@planchie/core";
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
