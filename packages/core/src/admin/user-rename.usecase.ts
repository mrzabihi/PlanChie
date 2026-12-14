import { eq } from "drizzle-orm";
import { db, user } from "@planchie/db";
import { Errors } from "@planchie/shared";
import { canonicalizeUsername, validateUsername } from "../profile/username";
import { devFindUserByHandle, devGetUser, devSetUserHandle, isDevAuthMode } from "../auth/dev-store";
import { logAdminSecurityEvent } from "./security-event";

/**
 * Admin-initiated username rename.
 *
 * A username is the account's public handle; renaming it is a sensitive,
 * auditable action. This usecase:
 *  - validates the new handle with the SAME canonicalizer the user-facing flow
 *    uses (so admin and self-service can never diverge);
 *  - enforces uniqueness (a taken handle is a clean 409, never a 500);
 *  - requires a non-empty reason (recorded in the audit trail);
 *  - writes a `user_renamed` security event with before/after, the acting admin
 *    id, and the reason — never the raw handle history beyond what the audit
 *    needs.
 *
 * The caller (admin route) is responsible for the permission check
 * (`admin.user.rename`) and MFA step-up before invoking this.
 */

export interface RenameUserInput {
  adminId: string;
  userId: string;
  newUsername: string;
  reason: string;
}

export type RenameUserResult =
  | { ok: true; userId: string; before: string | null; after: string }
  | { ok: false; code: "invalid" | "taken" | "not_found" | "reason_required"; message: string };

export async function renameUserHandle(input: RenameUserInput): Promise<RenameUserResult> {
  const reason = input.reason.trim();
  if (reason.length < 3) {
    return { ok: false, code: "reason_required", message: "دلیل تغییر نام کاربری الزامی است" };
  }

  const v = validateUsername(input.newUsername);
  if (!v.ok) {
    return { ok: false, code: "invalid", message: v.message ?? "نام کاربری معتبر نیست" };
  }
  const canonical = canonicalizeUsername(input.newUsername);

  if (isDevAuthMode()) {
    const target = devGetUser(input.userId);
    if (!target) {
      return { ok: false, code: "not_found", message: "کاربر پیدا نشد" };
    }
    const before = target.handle ?? null;
    if (before === canonical) {
      return { ok: true, userId: input.userId, before, after: canonical };
    }
    const holder = devFindUserByHandle(canonical);
    if (holder && holder.id !== input.userId) {
      return { ok: false, code: "taken", message: "این نام کاربری قبلاً گرفته شده است" };
    }
    devSetUserHandle(input.userId, canonical);
    await logAdminSecurityEvent({
      adminId: input.adminId,
      event: "user_renamed",
      severity: "warning",
      meta: { userId: input.userId, before, after: canonical, reason },
    });
    return { ok: true, userId: input.userId, before, after: canonical };
  }

  // DB path.
  const [target] = await db
    .select({ id: user.id, handle: user.handle })
    .from(user)
    .where(eq(user.id, input.userId))
    .limit(1);
  if (!target) {
    return { ok: false, code: "not_found", message: "کاربر پیدا نشد" };
  }
  const before = target.handle ?? null;
  if (before === canonical) {
    return { ok: true, userId: input.userId, before, after: canonical };
  }
  try {
    await db.update(user).set({ handle: canonical }).where(eq(user.id, input.userId));
  } catch (err) {
    if (isUniqueViolation(err)) {
      return { ok: false, code: "taken", message: "این نام کاربری قبلاً گرفته شده است" };
    }
    throw err;
  }
  await logAdminSecurityEvent({
    adminId: input.adminId,
    event: "user_renamed",
    severity: "warning",
    meta: { userId: input.userId, before, after: canonical, reason },
  });
  return { ok: true, userId: input.userId, before, after: canonical };
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23505"
  );
}

/** Guard helper: throws a forbidden error when the actor lacks the permission. */
export function assertCanRename(canRename: boolean): void {
  if (!canRename) throw Errors.forbidden();
}
