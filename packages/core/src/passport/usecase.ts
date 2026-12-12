import { isDevNoDbMode } from "../dev-mode";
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
export function listStamps(userId: string): PassportStamp[] {
  if (isDevNoDbMode()) return sortStampsNewestFirst(devListStamps(userId));
  // Real mode: SELECT … WHERE user_id = $owner (owner-scoped). Persistence is
  // wired in the DB phase (CI); the read-model shape is identical.
  return [];
}

/**
 * The three-option prompt. Only `"earned"` can create a stamp, and only after
 * the experience has ended. Idempotent: a second `"earned"` returns the
 * existing stamp (one stamp per experience) — no duplicate row.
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
