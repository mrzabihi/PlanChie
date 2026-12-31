import { NextResponse } from "next/server";
import { effectivePermissions, type AdminPermission } from "@planchie/core/admin";
import { getCurrentAdmin } from "@/lib/admin/session";
import { guardOrigin } from "@/lib/admin/origin-guard";
import { bridgeGet, bridgePost } from "@/lib/admin/bridge";

/**
 * /api/plans/commands — admin plan write commands (directive §5/§6).
 *
 * The admin app authorizes the caller and forwards the acting admin's id +
 * effective permission set to the web process, which is the single writer.
 * Every mutation is audited there.
 *
 * GET  ?view=trash → soft-deleted plans
 * POST { action, id?, input?, expectedVersion?, requestKey?, confirmTitle?, reason? }
 */
export const dynamic = "force-dynamic";

const WRITE_ACTIONS = new Set([
  "create",
  "update",
  "duplicate",
  "archive",
  "delete",
  "restore",
  "purge",
  "impact",
  "detail",
]);

export async function GET(request: Request) {
  const principal = await getCurrentAdmin();
  if (!principal) return NextResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 });
  if (principal.mustChangePassword) {
    return NextResponse.json({ code: "SETUP_REQUIRED" }, { status: 403 });
  }
  const perms = effectivePermissions(principal.roles, principal.permissionOverrides);
  if (!perms.has("admin.plan.read" as AdminPermission)) {
    return NextResponse.json({ code: "FORBIDDEN", message_fa: "مجوز مشاهدهٔ پلن را نداری" }, { status: 403 });
  }
  const url = new URL(request.url);
  const view = url.searchParams.get("view") ?? "trash";
  const result = await bridgeGet<{ rows: unknown[] }>(
    `/api/internal/admin/plans/commands?view=${encodeURIComponent(view)}`,
  );
  if (!result.ok) {
    return NextResponse.json({ code: "BRIDGE_ERROR", message_fa: result.message_fa }, { status: 502 });
  }
  return NextResponse.json(result.data);
}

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
    return NextResponse.json({ code: "FORBIDDEN", message_fa: "مجوز مدیریت پلن را نداری" }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const action = typeof body.action === "string" ? body.action : "";
  if (!WRITE_ACTIONS.has(action)) {
    return NextResponse.json({ code: "VALIDATION_FAILED", message_fa: "اقدام نامعتبر است" }, { status: 422 });
  }

  const result = await bridgePost<Record<string, unknown>>("/api/internal/admin/plans/commands", {
    ...body,
    action,
    adminId: principal.adminId,
    permissions: Array.from(perms),
  });
  if (!result.ok) {
    const status = result.upstreamStatus ?? 502;
    return NextResponse.json(
      { code: status === 409 ? "VERSION_CONFLICT" : "BRIDGE_ERROR", message_fa: result.message_fa },
      { status },
    );
  }
  return NextResponse.json(result.data);
}
