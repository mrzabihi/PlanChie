import { NextResponse } from "next/server";
import {
  devListAdminAccounts,
  effectivePermissions,
  isAdminDevMode,
} from "@planchie/core/admin";
import { getCurrentAdmin } from "@/lib/admin/session";

/**
 * GET /api/staff — the admin account directory.
 *
 * Admin accounts live in the admin process's own store (not the platform), so
 * this route reads them directly rather than through the bridge. Requires
 * `admin.account.read`. Never returns password hashes or the temporary-credential
 * hash. Admin auth is password-only (owner directive 2026-12-16).
 */
export async function GET() {
  const principal = await getCurrentAdmin();
  if (!principal) {
    return NextResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 });
  }
  const permissions = effectivePermissions(principal.roles, principal.permissionOverrides);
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
    mustChangePassword: a.mustChangePassword,
    userId: a.userId,
    permissionOverrides: a.permissionOverrides,
    createdAt: a.createdAt,
  }));

  return NextResponse.json({ asOf: new Date().toISOString(), rows });
}
