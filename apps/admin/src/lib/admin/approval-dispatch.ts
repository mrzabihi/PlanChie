import { bridgePost } from "./bridge";

/**
 * Server-side action dispatcher for maker-checker approvals.
 *
 * Each maker-checker action maps to a concrete side effect. Unknown actions are
 * refused (fail-closed) so a forged request cannot trigger arbitrary behaviour.
 *
 * IMPORTANT — no fake success: an action whose real effect is not wired yet
 * (there is no order/payment/settlement model in the platform) MUST throw
 * `NOT_IMPLEMENTED` rather than return `applied: true`. Returning success for a
 * financial or privilege operation that did nothing would be a silent fake
 * success, which the engineering constitution forbids. When the real effect
 * lands, replace the branch with the concrete ledger/settlement/role write and
 * add a test that proves it.
 */

export interface DispatchContext {
  adminId: string;
  approvalId: string;
  /**
   * The permission the checker was authorized against (the approval's recorded
   * `permission`). When provided, the dispatcher asserts it matches the action's
   * required permission — so a maker cannot record a benign permission while
   * smuggling a different action, and a checker who holds only the benign
   * permission cannot trigger the smuggled effect.
   */
  permission?: string;
}

/**
 * The permission each maker-checker action REQUIRES. This is the server-side
 * binding between an action and the privilege it needs; the approval's recorded
 * permission must equal it.
 */
export const ACTION_REQUIRED_PERMISSION: Record<string, string> = {
  "user.suspend": "admin.user.suspend",
  "order.refund": "admin.order.refund",
  "finance.refund": "admin.finance.refund",
  "finance.settle": "admin.finance.settle",
  "account.role.assign": "admin.account.role.assign",
  "flag.write": "admin.flag.write",
};

function notImplemented(): never {
  throw Object.assign(new Error("action not implemented"), {
    code: "NOT_IMPLEMENTED",
    httpStatus: 501,
    message_fa: "این عملیات هنوز به سامانهٔ واقعی وصل نشده و اجرا نمی‌شود",
  });
}

export async function dispatchAction(
  action: string,
  payload: Record<string, unknown>,
  ctx: DispatchContext,
): Promise<Record<string, unknown>> {
  // Bind the action to its required permission. If the caller supplied the
  // approval's recorded permission, it MUST match — otherwise a maker could
  // record a benign permission while smuggling a different action.
  const required = ACTION_REQUIRED_PERMISSION[action];
  if (required && ctx.permission !== undefined && ctx.permission !== required) {
    throw Object.assign(new Error("permission/action mismatch"), {
      code: "FORBIDDEN",
      httpStatus: 403,
      message_fa: "مجوز ثبت‌شده با این عملیات هم‌خوانی ندارد",
    });
  }

  switch (action) {
    case "user.suspend": {
      // Real effect: suspend/reactivate the platform user via the bridge. The
      // web process is the single writer; it records the security event + the
      // append-only action-log row with before/after.
      const userId = typeof payload.userId === "string" ? payload.userId : "";
      const mode = payload.action === "reactivate" ? "reactivate" : "suspend";
      const reason = typeof payload.reason === "string" ? payload.reason : "";
      if (!userId) {
        throw Object.assign(new Error("missing userId"), {
          code: "VALIDATION_FAILED",
          httpStatus: 422,
          message_fa: "شناسهٔ کاربر در درخواست نیست",
        });
      }
      const res = await bridgePost<{ ok: boolean; before: string; after: string }>(
        "/api/internal/admin/users/suspend",
        { adminId: ctx.adminId, userId, action: mode, reason, approvalId: ctx.approvalId },
      );
      if (!res.ok) {
        throw Object.assign(new Error("bridge failed"), {
          code: "BRIDGE_ERROR",
          httpStatus: 502,
          message_fa: res.message_fa,
        });
      }
      return { applied: true, action, userId, before: res.data.before, after: res.data.after };
    }
    case "order.refund":
    case "finance.refund":
    case "finance.settle":
    case "account.role.assign":
    case "flag.write":
      // No real effect wired yet — fail closed (see the module note above).
      return notImplemented();
    default:
      throw Object.assign(new Error("unknown action"), {
        code: "VALIDATION_FAILED",
        httpStatus: 422,
        message_fa: "این عملیات پشتیبانی نمی‌شود",
      });
  }
}
