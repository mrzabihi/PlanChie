import { suspendUser } from "@planchie/core/admin-bridge";
import {
  bridgeDisabledResponse,
  isInternalAdminAuthorized,
  isInternalAdminBridgeEnabled,
  unauthorizedResponse,
} from "@/lib/admin-bridge/auth";

/**
 * POST /api/internal/admin/users/suspend — admin suspend / reactivate a user.
 *
 * Service-token only. The admin app enforces the maker-checker approval
 * (`user.suspend` is a maker-checker permission) and MFA step-up BEFORE calling
 * this; this endpoint is the single writer so the web process stays the source
 * of truth. The usecase requires a reason, is idempotent, refuses deleted users,
 * and writes a security event + an append-only action-log row with before/after.
 */
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!isInternalAdminBridgeEnabled()) return bridgeDisabledResponse();
  if (!isInternalAdminAuthorized(req)) return unauthorizedResponse();

  let body: {
    adminId?: unknown;
    userId?: unknown;
    action?: unknown;
    reason?: unknown;
    approvalId?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return Response.json({ code: "INVALID_JSON", message_fa: "بدنهٔ درخواست معتبر نیست" }, { status: 400 });
  }

  const adminId = typeof body.adminId === "string" ? body.adminId.trim() : "";
  const userId = typeof body.userId === "string" ? body.userId.trim() : "";
  const action = body.action === "reactivate" ? "reactivate" : body.action === "suspend" ? "suspend" : "";
  const reason = typeof body.reason === "string" ? body.reason : "";
  const approvalId = typeof body.approvalId === "string" ? body.approvalId : null;

  if (!adminId || !userId || !action) {
    return Response.json(
      { code: "MISSING_FIELDS", message_fa: "شناسهٔ ادمین، کاربر و اقدام الزامی است" },
      { status: 422 },
    );
  }

  const result = await suspendUser({ adminId, userId, action, reason, approvalId });
  if (!result.ok) {
    const status =
      result.code === "not_found" ? 404 : result.code === "invalid_state" ? 409 : 422;
    return Response.json({ code: result.code, message_fa: result.message }, { status });
  }

  return Response.json({
    ok: true,
    userId: result.userId,
    before: result.before,
    after: result.after,
  });
}
