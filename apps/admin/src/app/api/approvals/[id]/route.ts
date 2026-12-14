import { NextResponse } from "next/server";
import { approveRequest, rejectRequest } from "@planchie/core/admin";
import { getCurrentAdmin } from "@/lib/admin/session";
import { guardOrigin } from "@/lib/admin/origin-guard";
import { bridgePost } from "@/lib/admin/bridge";

/**
 * POST /api/approvals/[id]  — decide a pending approval request.
 *
 * Body: { decision: "approve" | "reject", note?: string }
 *
 * The checker must be a DIFFERENT admin who holds the request's permission
 * (enforced in core). On approve, the action is applied via a server-side
 * dispatcher keyed by the request's `action` — never by client-supplied code.
 */
export const dynamic = "force-dynamic";

/**
 * Server-side action dispatcher. Each maker-checker action maps to a concrete
 * side effect. Unknown actions are refused (fail-closed) so a forged request
 * cannot trigger arbitrary behaviour.
 *
 * NOTE: the concrete money/membership effects are wired in Phase 3 (ledger +
 * settlement). Until then, the dispatcher records the applied payload as the
 * result — the two-person rule and audit trail are fully enforced, and the
 * effect is a no-op placeholder that Phase 3 replaces with real ledger writes.
 */
async function dispatchAction(
  action: string,
  payload: Record<string, unknown>,
  ctx: { adminId: string; approvalId: string },
): Promise<Record<string, unknown>> {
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
      // Phase 3 wires the real ledger/settlement effect here.
      return { applied: true, action, payload };
    default:
      throw Object.assign(new Error("unknown action"), {
        code: "VALIDATION_FAILED",
        httpStatus: 422,
        message_fa: "این عملیات پشتیبانی نمی‌شود",
      });
  }
}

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
