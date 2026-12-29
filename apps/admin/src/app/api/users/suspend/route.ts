import { NextResponse } from "next/server";
import { createApprovalRequest, effectivePermissions, type AdminPermission } from "@planchie/core/admin";
import { getCurrentAdmin } from "@/lib/admin/session";
import { guardOrigin } from "@/lib/admin/origin-guard";

/**
 * POST /api/users/suspend — request a user suspend/reactivate (P2.2).
 *
 * Suspension is a maker-checker permission (`admin.user.suspend`), so a single
 * admin cannot flip it. This endpoint opens an approval request; a DIFFERENT
 * admin approves it via /api/approvals/[id], whose dispatcher applies the real
 * effect through the bridge.
 */
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const csrf = guardOrigin(request);
  if (csrf) return csrf;

  const principal = await getCurrentAdmin();
  if (!principal) return NextResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 });
  if (principal.mustChangePassword) {
    return NextResponse.json({ code: "SETUP_REQUIRED" }, { status: 403 });
  }

  const perms = effectivePermissions(principal.roles, principal.permissionOverrides);
  if (!perms.has("admin.user.suspend" as AdminPermission)) {
    return NextResponse.json({ code: "FORBIDDEN", message_fa: "مجوز تعلیق کاربر را نداری" }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const userId = typeof body.userId === "string" ? body.userId : "";
  const mode = body.action === "reactivate" ? "reactivate" : "suspend";
  const reason = typeof body.reason === "string" ? body.reason : "";

  if (!userId) {
    return NextResponse.json(
      { code: "VALIDATION_FAILED", message_fa: "شناسهٔ کاربر الزامی است" },
      { status: 422 },
    );
  }

  // The reason is mandatory and must be meaningful (≥3 chars). The client
  // blocks a short reason too, but the server is the real boundary: a direct
  // request must not open an approval with an empty or trivial reason.
  if (reason.trim().length < 3) {
    return NextResponse.json(
      { code: "VALIDATION_FAILED", message_fa: "دلیل این تغییر الزامی است (حداقل ۳ نویسه)" },
      { status: 422 },
    );
  }

  try {
    const view = await createApprovalRequest(
      {
        adminId: principal.adminId,
        roles: principal.roles,
        permissionOverrides: principal.permissionOverrides,
      },
      {
        permission: "admin.user.suspend" as AdminPermission,
        action: "user.suspend",
        entityType: "user",
        entityId: userId,
        payload: { userId, action: mode, reason },
        reason,
      },
    );
    return NextResponse.json({ ok: true, approval: view });
  } catch (err) {
    const e = err as { code?: string; httpStatus?: number; message_fa?: string };
    return NextResponse.json(
      { code: e.code ?? "INTERNAL", message_fa: e.message_fa ?? "خطای غیرمنتظره" },
      { status: e.httpStatus ?? 500 },
    );
  }
}
