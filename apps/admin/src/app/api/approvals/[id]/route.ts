import { NextResponse } from "next/server";
import { approveRequest, rejectRequest } from "@planchie/core/admin";
import { getCurrentAdmin } from "@/lib/admin/session";
import { guardOrigin } from "@/lib/admin/origin-guard";
import { dispatchAction } from "@/lib/admin/approval-dispatch";

/**
 * POST /api/approvals/[id]  — decide a pending approval request.
 *
 * Body: { decision: "approve" | "reject", note?: string }
 *
 * The checker must be a DIFFERENT admin who holds the request's permission
 * (enforced in core). On approve, the action is applied via a server-side
 * dispatcher keyed by the request's `action` — never by client-supplied code.
 * See `approval-dispatch.ts` for the fail-closed action map.
 */
export const dynamic = "force-dynamic";

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const csrf = guardOrigin(request);
  if (csrf) return csrf;

  const principal = await getCurrentAdmin();
  if (!principal) return NextResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 });
  if (principal.mustChangePassword) {
    return NextResponse.json({ code: "SETUP_REQUIRED" }, { status: 403 });
  }

  const { id } = await ctx.params;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const decision = body.decision;
  const note = typeof body.note === "string" ? body.note : undefined;

  const actor = {
    adminId: principal.adminId,
    roles: principal.roles,
    permissionOverrides: principal.permissionOverrides,
  };

  try {
    if (decision === "approve") {
      const view = await approveRequest(actor, id, (approval) =>
        dispatchAction(approval.action, approval.payload, {
          adminId: principal.adminId,
          approvalId: id,
          permission: approval.permission,
        }),
      );
      return NextResponse.json({ ok: true, approval: view });
    }
    if (decision === "reject") {
      const view = await rejectRequest(actor, id, note ?? "");
      return NextResponse.json({ ok: true, approval: view });
    }
    return NextResponse.json(
      { code: "VALIDATION_FAILED", message_fa: "تصمیم نامعتبر است" },
      { status: 422 },
    );
  } catch (err) {
    const e = err as { code?: string; httpStatus?: number; message_fa?: string };
    return NextResponse.json(
      { code: e.code ?? "INTERNAL", message_fa: e.message_fa ?? "خطای غیرمنتظره" },
      { status: e.httpStatus ?? 500 },
    );
  }
}
