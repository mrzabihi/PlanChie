import { NextResponse } from "next/server";
import { effectivePermissions, type AdminPermission } from "@planchie/core/admin";
import { getCurrentAdmin } from "@/lib/admin/session";
import { guardOrigin } from "@/lib/admin/origin-guard";
import { bridgeGet, bridgePost } from "@/lib/admin/bridge";

/**
 * /api/surprise-wheel — admin proxy for «مدیریت گردونهٔ غافلگیرم کن».
 *
 * GET  ?view=all|policy|priorities|campaigns|report|audit
 * POST { action, input?, id?, paused? }
 *
 * Read requires `admin.flag.read`; write requires `admin.flag.write` (a
 * report-reader admin has no change right). The web process is the single
 * writer via the bridge; this route only authorizes and forwards the actor's
 * identity so the web side can audit the allowed role.
 */
export const dynamic = "force-dynamic";

const WRITE_ACTIONS = new Set([
  "policy",
  "policy.preview",
  "policy.rollback",
  "priority",
  "priority.pause",
  "priority.reset",
  "campaign",
]);

export async function GET(request: Request) {
  const principal = await getCurrentAdmin();
  if (!principal) return NextResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 });
  if (principal.mustChangePassword) {
    return NextResponse.json({ code: "SETUP_REQUIRED" }, { status: 403 });
  }
  const perms = effectivePermissions(principal.roles, principal.permissionOverrides);
  if (!perms.has("admin.flag.read" as AdminPermission)) {
    return NextResponse.json(
      { code: "FORBIDDEN", message_fa: "مجوز مشاهدهٔ گردونه را نداری" },
      { status: 403 },
    );
  }
  const view = new URL(request.url).searchParams.get("view") ?? "all";
  const result = await bridgeGet<Record<string, unknown>>(
    `/api/internal/admin/surprise-wheel?view=${encodeURIComponent(view)}`,
  );
  if (!result.ok) {
    return NextResponse.json(
      { code: "BRIDGE_ERROR", message_fa: result.message_fa },
      { status: 502 },
    );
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
  if (!perms.has("admin.flag.write" as AdminPermission)) {
    return NextResponse.json(
      { code: "FORBIDDEN", message_fa: "مجوز تغییر گردونه را نداری" },
      { status: 403 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const action = typeof body.action === "string" ? body.action : "";
  if (!WRITE_ACTIONS.has(action) && action !== "simulate") {
    return NextResponse.json(
      { code: "UNKNOWN_ACTION", message_fa: "عملیات نامعتبر است" },
      { status: 422 },
    );
  }

  // Forward the actor identity so the web side records the allowed role.
  const result = await bridgePost<Record<string, unknown>>(
    "/api/internal/admin/surprise-wheel",
    {
      action,
      input: body.input,
      id: body.id,
      paused: body.paused,
      toVersion: body.toVersion,
      reason: body.reason,
      __actor: {
        adminId: principal.adminId,
        role: principal.roles[0] ?? "unknown",
        canWrite: true,
      },
    },
  );
  if (!result.ok) {
    return NextResponse.json(
      { code: "BRIDGE_ERROR", message_fa: result.message_fa },
      { status: 502 },
    );
  }
  return NextResponse.json(result.data);
}
