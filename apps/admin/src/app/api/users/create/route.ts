import { NextResponse } from "next/server";
import { effectivePermissions } from "@planchie/core/admin";
import { getCurrentAdmin } from "@/lib/admin/session";
import { bridgePost } from "@/lib/admin/bridge";
import { guardOrigin } from "@/lib/admin/origin-guard";

/**
 * POST /api/users/create
 *
 * Create a plain `user` account from the admin panel (directive §5). Body:
 *   { identifier, displayName?, handle?, requestKey, reason? }
 *
 * Guards (defense in depth):
 *  - authenticated admin session;
 *  - `admin.user.create` permission (roles + per-admin overrides);
 *  - a unique request key (idempotent create — a retry returns the same id).
 *
 * Creation is NOT verification: the contact is stored unverified and the owner
 * must complete the normal OTP flow. No shared default password is issued and
 * the role is forced to `user` (privileged roles stay behind
 * `admin.account.role.assign`, maker-checker).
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
  if (!perms.has("admin.user.create")) {
    return NextResponse.json({ code: "FORBIDDEN" }, { status: 403 });
  }

  let body: {
    identifier?: unknown;
    displayName?: unknown;
    handle?: unknown;
    requestKey?: unknown;
    reason?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ code: "INVALID_JSON" }, { status: 400 });
  }

  const identifier = typeof body.identifier === "string" ? body.identifier.trim() : "";
  const requestKey = typeof body.requestKey === "string" ? body.requestKey.trim() : "";
  if (!identifier || requestKey.length < 8) {
    return NextResponse.json({ code: "MISSING_FIELDS" }, { status: 422 });
  }

  const result = await bridgePost<{ ok: true; id: string; version: number; replayed: boolean }>(
    "/api/internal/admin/users/create",
    {
      adminId: principal.adminId,
      permissions: Array.from(perms),
      requestKey,
      reason: typeof body.reason === "string" ? body.reason : null,
      input: {
        identifier,
        displayName: typeof body.displayName === "string" ? body.displayName : null,
        handle: typeof body.handle === "string" ? body.handle : null,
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
