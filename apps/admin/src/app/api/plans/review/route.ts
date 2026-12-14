import { NextResponse } from "next/server";
import { effectivePermissions, type AdminPermission } from "@planchie/core/admin";
import { getCurrentAdmin } from "@/lib/admin/session";
import { guardOrigin } from "@/lib/admin/origin-guard";
import { bridgePost } from "@/lib/admin/bridge";

/**
 * POST /api/plans/review — editorial review of a pending plan (P2.1).
 *
 * Requires `admin.plan.moderate`. The web process is the single writer (via the
 * bridge), so the plan state transition and its audit trail live there. The
 * admin app only authorizes and forwards.
 */
export const dynamic = "force-dynamic";

const ACTIONS = ["approve", "request_revision", "reject"] as const;

export async function POST(request: Request) {
  const csrf = guardOrigin(request);
  if (csrf) return csrf;

  const principal = await getCurrentAdmin();
  if (!principal) return NextResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 });
  if (principal.mustChangePassword) {
    return NextResponse.json({ code: "SETUP_REQUIRED" }, { status: 403 });
  }

  const perms = effectivePermissions(principal.roles, principal.permissionOverrides);
  if (!perms.has("admin.plan.moderate" as AdminPermission)) {
    return NextResponse.json({ code: "FORBIDDEN", message_fa: "مجوز بازبینی پلن را نداری" }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const planId = typeof body.planId === "string" ? body.planId : "";
  const action = typeof body.action === "string" ? body.action : "";
  const note = typeof body.note === "string" ? body.note : undefined;

  if (!planId || !ACTIONS.includes(action as (typeof ACTIONS)[number])) {
    return NextResponse.json(
      { code: "VALIDATION_FAILED", message_fa: "شناسهٔ پلن و اقدام معتبر الزامی است" },
      { status: 422 },
    );
  }

  const result = await bridgePost<{ ok: boolean; id: string; status: string }>(
    "/api/internal/admin/plans/review",
    { planId, action, note, adminId: principal.adminId },
  );
  if (!result.ok) {
    return NextResponse.json({ code: "BRIDGE_ERROR", message_fa: result.message_fa }, { status: 502 });
  }
  return NextResponse.json(result.data);
}
