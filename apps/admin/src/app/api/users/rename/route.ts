import { NextResponse } from "next/server";
import { effectivePermissions, verifyAdminStepUp } from "@planchie/core/admin";
import { getCurrentAdmin } from "@/lib/admin/session";
import { bridgePost } from "@/lib/admin/bridge";
import { guardOrigin } from "@/lib/admin/origin-guard";

/**
 * POST /api/users/rename
 *
 * Admin-initiated rename of a platform user's public handle. Body:
 *   { userId, newUsername, reason, totp }
 *
 * Guards (defense in depth):
 *  - authenticated admin session;
 *  - `admin.user.rename` permission (roles + per-admin overrides);
 *  - MFA step-up: the acting admin re-enters a current TOTP code, verified with
 *    replay protection, so a stolen session alone cannot rename anyone;
 *  - a non-empty reason (recorded in the audit trail by the web usecase).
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
  if (!perms.has("admin.user.rename")) {
    return NextResponse.json({ code: "FORBIDDEN" }, { status: 403 });
  }

  let body: { userId?: unknown; newUsername?: unknown; reason?: unknown; totp?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ code: "INVALID_JSON" }, { status: 400 });
  }

  const userId = typeof body.userId === "string" ? body.userId.trim() : "";
  const newUsername = typeof body.newUsername === "string" ? body.newUsername.trim() : "";
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  const totp = typeof body.totp === "string" ? body.totp.trim() : "";

  if (!userId || !newUsername || !reason || !totp) {
    return NextResponse.json({ code: "MISSING_FIELDS" }, { status: 422 });
  }

  const steppedUp = await verifyAdminStepUp(principal.adminId, totp);
  if (!steppedUp) {
    return NextResponse.json({ code: "STEP_UP_FAILED" }, { status: 403 });
  }

  const result = await bridgePost<{ ok: true; before: string | null; after: string }>(
    "/api/internal/admin/users/rename",
    { adminId: principal.adminId, userId, newUsername, reason },
  );

  if (!result.ok) {
    const status = result.reason === "unauthorized" ? 502 : result.reason === "disabled" ? 503 : 502;
    return NextResponse.json({ code: "BRIDGE_ERROR", message_fa: result.message_fa }, { status });
  }

  return NextResponse.json(result.data);
}
