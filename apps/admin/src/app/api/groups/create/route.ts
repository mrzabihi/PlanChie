import { NextResponse } from "next/server";
import { effectivePermissions } from "@planchie/core/admin";
import { getCurrentAdmin } from "@/lib/admin/session";
import { bridgePost } from "@/lib/admin/bridge";
import { guardOrigin } from "@/lib/admin/origin-guard";

/**
 * POST /api/groups/create
 *
 * Create a group (channel) from the admin panel (directive §5). Body:
 *   { handle, name, description?, visibility?, joinPolicy?, requestKey, reason? }
 *
 * Guards (defense in depth):
 *  - authenticated admin session;
 *  - `admin.group.manage` permission (roles + per-admin overrides);
 *  - a unique request key (idempotent create — a retry returns the same id).
 *
 * The actual write happens in the web process via the service-token bridge, so
 * the platform stays the single source of truth.
 */
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const csrf = guardOrigin(request);
  if (csrf) return csrf;
  const principal = await getCurrentAdmin();
  if (!principal) {
    return NextResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 });
  }
  if (principal.mustChangePassword) {
    return NextResponse.json({ code: "SETUP_REQUIRED" }, { status: 403 });
  }

  const perms = effectivePermissions(principal.roles, principal.permissionOverrides);
  if (!perms.has("admin.group.manage")) {
    return NextResponse.json({ code: "FORBIDDEN" }, { status: 403 });
  }

  let body: {
    handle?: unknown;
    name?: unknown;
    description?: unknown;
    visibility?: unknown;
    joinPolicy?: unknown;
    requestKey?: unknown;
    reason?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ code: "INVALID_JSON" }, { status: 400 });
  }

  const handle = typeof body.handle === "string" ? body.handle.trim() : "";
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const requestKey = typeof body.requestKey === "string" ? body.requestKey.trim() : "";
  if (!handle || !name || requestKey.length < 8) {
    return NextResponse.json({ code: "MISSING_FIELDS" }, { status: 422 });
  }

  const result = await bridgePost<{ ok: true; id: string; version: number; replayed: boolean }>(
    "/api/internal/admin/groups/create",
    {
      adminId: principal.adminId,
      permissions: Array.from(perms),
      requestKey,
      reason: typeof body.reason === "string" ? body.reason : null,
      input: {
        handle,
        name,
        description: typeof body.description === "string" ? body.description : null,
        visibility: typeof body.visibility === "string" ? body.visibility : undefined,
        joinPolicy: typeof body.joinPolicy === "string" ? body.joinPolicy : undefined,
      },
    },
  );

  if (!result.ok) {
    const upstream = result.upstreamStatus ?? 0;
    const status =
      result.reason === "disabled"
        ? 503
        : upstream === 409
          ? 409
          : upstream >= 400 && upstream < 500
            ? 422
            : 502;
    const code =
      status === 409 ? "CONFLICT" : status === 422 ? "VALIDATION_FAILED" : "BRIDGE_ERROR";
    return NextResponse.json({ code, message_fa: result.message_fa }, { status });
  }

  return NextResponse.json(result.data);
}
