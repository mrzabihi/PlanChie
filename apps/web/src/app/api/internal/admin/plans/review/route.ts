import { reviewPlan, recordAdminAction, type ReviewAction } from "@planchie/core/admin-bridge";
import {
  bridgeDisabledResponse,
  isInternalAdminAuthorized,
  isInternalAdminBridgeEnabled,
  unauthorizedResponse,
} from "@/lib/admin-bridge/auth";

/**
 * POST /api/internal/admin/plans/review — editorial review of a pending plan.
 *
 * Service-token only. The admin app performs the permission check
 * (`admin.plan.moderate`) and MFA step-up before calling this; this endpoint is
 * the single writer so the web process stays the source of truth. The usecase
 * enforces the pending_review → approved|needs_revision|rejected transition,
 * curator world-scoping, and a required note for request_revision.
 */
export const dynamic = "force-dynamic";

const ACTIONS: ReviewAction[] = ["approve", "request_revision", "reject"];

export async function POST(req: Request) {
  if (!isInternalAdminBridgeEnabled()) return bridgeDisabledResponse();
  if (!isInternalAdminAuthorized(req)) return unauthorizedResponse();

  let body: { planId?: unknown; action?: unknown; note?: unknown; adminId?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ code: "INVALID_JSON", message_fa: "بدنهٔ درخواست معتبر نیست" }, { status: 400 });
  }

  const planId = typeof body.planId === "string" ? body.planId.trim() : "";
  const action = typeof body.action === "string" ? body.action : "";
  const note = typeof body.note === "string" ? body.note : undefined;

  if (!planId || !ACTIONS.includes(action as ReviewAction)) {
    return Response.json(
      { code: "MISSING_FIELDS", message_fa: "شناسهٔ پلن و اقدام معتبر الزامی است" },
      { status: 422 },
    );
  }

  try {
    // The admin panel is a trusted, role-gated surface; it acts as an admin
    // reviewer (bypasses curator world-scoping, which is a curator-only rule).
    const adminId = typeof body.adminId === "string" ? body.adminId : "admin";
    const result = await reviewPlan(planId, action as ReviewAction, note, {
      userId: adminId,
      role: "admin",
    });
    // Append-only audit trail: every editorial decision is recorded (who, what,
    // which plan, before/after status). A trail that can be skipped is not a
    // trail, so this runs on the success path before the response.
    await recordAdminAction({
      adminId,
      action: `plan.review.${action}`,
      entityType: "plan",
      entityId: planId,
      before: { status: "pending_review" },
      after: { status: result.status },
      reason: note ?? null,
    });
    return Response.json({ ok: true, id: result.id, status: result.status });
  } catch (err) {
    const e = err as { code?: string; httpStatus?: number; message_fa?: string };
    const status = typeof e.httpStatus === "number" ? e.httpStatus : 500;
    return Response.json(
      { code: e.code ?? "INTERNAL", message_fa: e.message_fa ?? "خطای سرور" },
      { status },
    );
  }
}
