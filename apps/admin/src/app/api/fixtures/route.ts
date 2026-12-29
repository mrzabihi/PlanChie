import { NextResponse } from "next/server";
import { effectivePermissions, type AdminPermission } from "@planchie/core/admin";
import { getCurrentAdmin } from "@/lib/admin/session";
import { guardOrigin } from "@/lib/admin/origin-guard";
import { bridgeGet, bridgePost } from "@/lib/admin/bridge";

/**
 * /api/fixtures — fixture import pipeline (directive §4).
 *
 * GET  → dry-run preview (classify every fixture, write nothing)
 * POST → apply the import (idempotent; only `new` rows are written)
 *
 * Requires `admin.plan.moderate` (the import creates plans/groups). The web
 * process is the single writer and records the audit row.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const principal = await getCurrentAdmin();
  if (!principal) return NextResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 });
  if (principal.mustChangePassword) {
    return NextResponse.json({ code: "SETUP_REQUIRED" }, { status: 403 });
  }
  const perms = effectivePermissions(principal.roles, principal.permissionOverrides);
  if (!perms.has("admin.plan.moderate" as AdminPermission)) {
    return NextResponse.json({ code: "FORBIDDEN", message_fa: "مجوز واردسازی نمونه‌ها را نداری" }, { status: 403 });
  }
  const result = await bridgeGet<{ report: unknown }>("/api/internal/admin/fixtures");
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
    return NextResponse.json({ code: "FORBIDDEN", message_fa: "مجوز واردسازی نمونه‌ها را نداری" }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const result = await bridgePost<{ report: unknown }>("/api/internal/admin/fixtures", {
    adminId: principal.adminId,
    includeGroups: body.includeGroups !== false,
    reason: typeof body.reason === "string" ? body.reason : null,
  });
  if (!result.ok) {
    return NextResponse.json({ code: "BRIDGE_ERROR", message_fa: result.message_fa }, { status: 502 });
  }
  return NextResponse.json(result.data);
}
