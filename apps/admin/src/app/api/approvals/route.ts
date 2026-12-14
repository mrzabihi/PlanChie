import { NextResponse } from "next/server";
import {
  createApprovalRequest,
  isMakerChecker,
  listApprovals,
  type AdminPermission,
  type ApprovalView,
} from "@planchie/core/admin";
import { getCurrentAdmin } from "@/lib/admin/session";
import { guardOrigin } from "@/lib/admin/origin-guard";

/**
 * GET  /api/approvals?status=pending  — list approval requests.
 * POST /api/approvals                 — open a maker-checker request.
 *
 * Both require a valid admin session. Creating a request additionally requires
 * the permission the action needs, and the action must be a maker-checker one.
 */
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const principal = await getCurrentAdmin();
  if (!principal) return NextResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 });
  if (principal.mustChangePassword) {
    return NextResponse.json({ code: "SETUP_REQUIRED" }, { status: 403 });
  }

  const url = new URL(request.url);
  const statusParam = url.searchParams.get("status");
  const status =
    statusParam === "pending" ||
    statusParam === "approved" ||
    statusParam === "rejected" ||
    statusParam === "expired"
      ? (statusParam as ApprovalView["status"])
      : undefined;

  const rows = await listApprovals(status ? { status } : undefined);
  return NextResponse.json({ rows });
}

export async function POST(request: Request) {
  const csrf = guardOrigin(request);
  if (csrf) return csrf;

  const principal = await getCurrentAdmin();
  if (!principal) return NextResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 });
  if (principal.mustChangePassword) {
    return NextResponse.json({ code: "SETUP_REQUIRED" }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const permission = typeof body.permission === "string" ? body.permission : "";
  if (!isMakerChecker(permission as AdminPermission)) {
    return NextResponse.json(
      { code: "VALIDATION_FAILED", message_fa: "این عملیات نیاز به تأیید دوگانه ندارد" },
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
        permission: permission as AdminPermission,
        action: typeof body.action === "string" ? body.action : "",
        entityType: typeof body.entityType === "string" ? body.entityType : "",
        entityId: typeof body.entityId === "string" ? body.entityId : null,
        payload:
          body.payload && typeof body.payload === "object"
            ? (body.payload as Record<string, unknown>)
            : {},
        reason: typeof body.reason === "string" ? body.reason : "",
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
