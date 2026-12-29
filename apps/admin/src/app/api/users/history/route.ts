import { NextResponse } from "next/server";
import { effectivePermissions } from "@planchie/core/admin";
import { getCurrentAdmin } from "@/lib/admin/session";
import { bridgeGet } from "@/lib/admin/bridge";

/**
 * GET /api/users/history?userId=<id> — the append-only admin action trail for
 * one user (suspend, reactivate, rename, …). Read-only; the audit trail is
 * written by the usecases that perform the action, never here.
 *
 * Requires `admin.user.read` (the same permission that lets an admin see the
 * user list). The bridge re-checks the service token.
 */
export const dynamic = "force-dynamic";

interface AuditRow {
  id: string;
  adminId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  reason: string | null;
  approvalId: string | null;
  createdAt: string;
}

export async function GET(request: Request) {
  const principal = await getCurrentAdmin();
  if (!principal) return NextResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 });
  if (principal.mustChangePassword) {
    return NextResponse.json({ code: "SETUP_REQUIRED" }, { status: 403 });
  }

  const perms = effectivePermissions(principal.roles, principal.permissionOverrides);
  if (!perms.has("admin.user.read")) {
    return NextResponse.json({ code: "FORBIDDEN" }, { status: 403 });
  }

  const userId = new URL(request.url).searchParams.get("userId")?.trim() ?? "";
  if (!userId) {
    return NextResponse.json({ code: "VALIDATION_FAILED" }, { status: 422 });
  }

  const result = await bridgeGet<{ asOf: string; rows: AuditRow[] }>(
    `/api/internal/admin/audit?entityType=user&entityId=${encodeURIComponent(userId)}&limit=50`,
  );
  if (!result.ok) {
    return NextResponse.json(
      { code: "BRIDGE_ERROR", message_fa: result.message_fa },
      { status: result.reason === "disabled" ? 503 : 502 },
    );
  }

  return NextResponse.json(result.data);
}
