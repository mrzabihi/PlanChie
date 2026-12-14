import { eq } from "drizzle-orm";
import { db, user } from "@planchie/db";
import { devGetUser, devSetUserStatus, isDevAuthMode } from "../auth/dev-store";
import { recordAdminAction } from "./audit.usecase";
import { logAdminSecurityEvent } from "./security-event";

/**
 * Admin-initiated user suspend / reactivate (Phase 2, P2.2).
 *
 * Suspending a user is a sensitive, auditable action that affects the person's
 * access to the platform. Per non-negotiable #10 a single admin must not be able
 * to flip a suspension state unilaterally — the admin route enforces the
 * maker-checker approval (the action is `user.suspend`, a maker-checker
 * permission) BEFORE calling this. This usecase is the single writer:
 *  - requires a non-empty reason (recorded in the audit trail);
 *  - is idempotent (suspending an already-suspended user is a no-op success);
 *  - writes a `user_suspended` / `user_reactivated` security event AND an
 *    append-only `admin_action_log` row with before/after.
 *
 * The caller (admin route) is responsible for the permission check
 * (`admin.user.suspend`) and MFA step-up before invoking this.
 */

export type SuspendAction = "suspend" | "reactivate";

export interface SuspendUserInput {
  adminId: string;
  userId: string;
  action: SuspendAction;
  reason: string;
  /** The approval request that authorized this action (maker-checker). */
  approvalId?: string | null;
  ipHash?: string | null;
}

export type SuspendUserResult =
  | { ok: true; userId: string; before: string; after: string }
  | { ok: false; code: "not_found" | "reason_required" | "invalid_state"; message: string };

export async function suspendUser(input: SuspendUserInput): Promise<SuspendUserResult> {
  const reason = input.reason.trim();
  if (reason.length < 3) {
    return { ok: false, code: "reason_required", message: "دلیل تعلیق یا فعال‌سازی الزامی است" };
  }

  const targetStatus = input.action === "suspend" ? "suspended" : "active";

  if (isDevAuthMode()) {
    const target = devGetUser(input.userId);
    if (!target) {
      return { ok: false, code: "not_found", message: "کاربر پیدا نشد" };
    }
    if (target.status === "deleted") {
      return { ok: false, code: "invalid_state", message: "کاربر حذف‌شده قابل تغییر وضعیت نیست" };
    }
    const before = target.status;
    if (before === targetStatus) {
      // Idempotent: already in the requested state.
      return { ok: true, userId: input.userId, before, after: targetStatus };
    }
    devSetUserStatus(input.userId, targetStatus);
    await afterStatusChange(input, before, targetStatus, reason);
    return { ok: true, userId: input.userId, before, after: targetStatus };
  }

  // DB path.
  const [target] = await db
    .select({ id: user.id, status: user.status })
    .from(user)
    .where(eq(user.id, input.userId))
    .limit(1);
  if (!target) {
    return { ok: false, code: "not_found", message: "کاربر پیدا نشد" };
  }
  if (target.status === "deleted") {
    return { ok: false, code: "invalid_state", message: "کاربر حذف‌شده قابل تغییر وضعیت نیست" };
  }
  const before = target.status;
  if (before === targetStatus) {
    return { ok: true, userId: input.userId, before, after: targetStatus };
  }
  await db.update(user).set({ status: targetStatus }).where(eq(user.id, input.userId));
  await afterStatusChange(input, before, targetStatus, reason);
  return { ok: true, userId: input.userId, before, after: targetStatus };
}

async function afterStatusChange(
  input: SuspendUserInput,
  before: string,
  after: string,
  reason: string,
): Promise<void> {
  await logAdminSecurityEvent({
    adminId: input.adminId,
    event: input.action === "suspend" ? "user_suspended" : "user_reactivated",
    severity: "warning",
    ipHash: input.ipHash ?? null,
    meta: { userId: input.userId, before, after, reason },
  });
  await recordAdminAction({
    adminId: input.adminId,
    action: input.action === "suspend" ? "user.suspend" : "user.reactivate",
    entityType: "user",
    entityId: input.userId,
    before: { status: before },
    after: { status: after },
    reason,
    approvalId: input.approvalId ?? null,
    ipHash: input.ipHash ?? null,
  });
}
