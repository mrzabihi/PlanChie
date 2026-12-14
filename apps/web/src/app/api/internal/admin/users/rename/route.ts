import { renameUserHandle } from "@planchie/core/admin";
import {
  bridgeDisabledResponse,
  isInternalAdminAuthorized,
  isInternalAdminBridgeEnabled,
  unauthorizedResponse,
} from "@/lib/admin-bridge/auth";

/**
 * POST /api/internal/admin/users/rename — admin-initiated username rename.
 *
 * Service-token only. The admin app performs the permission check
 * (`admin.user.rename`) and MFA step-up before calling this; this endpoint is
 * the single writer so the web process stays the source of truth. The usecase
 * validates + canonicalizes the handle, enforces uniqueness, requires a reason,
 * and writes a `user_renamed` security event with before/after.
 */
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!isInternalAdminBridgeEnabled()) return bridgeDisabledResponse();
  if (!isInternalAdminAuthorized(req)) return unauthorizedResponse();

  let body: { adminId?: unknown; userId?: unknown; newUsername?: unknown; reason?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ code: "INVALID_JSON", message_fa: "بدنهٔ درخواست معتبر نیست" }, { status: 400 });
  }

  const adminId = typeof body.adminId === "string" ? body.adminId.trim() : "";
  const userId = typeof body.userId === "string" ? body.userId.trim() : "";
  const newUsername = typeof body.newUsername === "string" ? body.newUsername : "";
  const reason = typeof body.reason === "string" ? body.reason : "";

  if (!adminId || !userId || !newUsername) {
    return Response.json(
      { code: "MISSING_FIELDS", message_fa: "شناسهٔ ادمین، کاربر و نام کاربری الزامی است" },
      { status: 422 },
    );
  }

  const result = await renameUserHandle({ adminId, userId, newUsername, reason });
  if (!result.ok) {
    const status =
      result.code === "not_found" ? 404 : result.code === "taken" ? 409 : 422;
    return Response.json({ code: result.code, message_fa: result.message }, { status });
  }

  return Response.json({
    ok: true,
    userId: result.userId,
    before: result.before,
    after: result.after,
  });
}
