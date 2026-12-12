import { NextResponse } from "next/server";
import { permissionsForRoles } from "@planchie/core/admin";
import { devListAdminAccounts, isAdminDevMode } from "@planchie/core/admin";
import { getCurrentAdmin } from "@/lib/admin/session";

/**
 * GET /api/staff — the admin account directory.
 *
 * Admin accounts live in the admin process's own store (not the platform), so
 * this route reads them directly rather than through the bridge. Requires
 * `admin.account.read`. Never returns password hashes or TOTP secrets.
 */
export async function GET() {
  const principal = await getCurrentAdmin();
  if (!principal) {
    return NextResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 });
  }
  const permissions = permissionsForRoles(principal.roles);
  if (!permissions.has("admin.account.read")) {
    return NextResponse.json({ code: "FORBIDDEN" }, { status: 403 });
  }

  if (!isAdminDevMode()) {
    // Production reads the DB-backed repository; not wired in this dev slice.
    return NextResponse.json({ asOf: new Date().toISOString(), rows: [] });
  }

  const rows = devListAdminAccounts().map((a) => ({
    id: a.id,
    username: a.username,
    roles: a.roles,
    status: a.status,
    mfaEnabled: a.mfaEnabled,
    mustChangePassword: a.mustChangePassword,
    createdAt: a.createdAt,
  }));

  return NextResponse.json({ asOf: new Date().toISOString(), rows });
}
