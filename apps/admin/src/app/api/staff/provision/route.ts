import { NextResponse } from "next/server";
import {
  effectivePermissions,
  isAdminRole,
  provisionAdmin,
  type AdminRole,
  type PermissionOverride,
} from "@planchie/core/admin";
import { getCurrentAdmin } from "@/lib/admin/session";
import { bridgeGet } from "@/lib/admin/bridge";
import { guardOrigin } from "@/lib/admin/origin-guard";

/**
 * POST /api/staff/provision
 *
 * Turn an EXISTING platform user into an admin identity. Body:
 *   { userId, username, roles?, permissionOverrides? }
 *
 * Requires `admin.account.create`. The new admin starts `invited` with a
 * read-only role set and a one-time temporary credential, which is returned
 * ONCE in the response for the Super Admin to deliver. It is never stored in
 * plaintext and cannot be recovered later.
 *
 * Guards:
 *  - the actor cannot grant a role they do not themselves hold (no privilege
 *    escalation), and cannot create a `super_admin` unless they are one;
 *  - only one admin identity may exist per platform user (enforced in core).
 */
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const csrf = guardOrigin(request);
  if (csrf) return csrf;
  const principal = await getCurrentAdmin();
  if (!principal) {
    return NextResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 });
  }
  const perms = effectivePermissions(principal.roles, principal.permissionOverrides);
  if (!perms.has("admin.account.write")) {
    return NextResponse.json({ code: "FORBIDDEN" }, { status: 403 });
  }

  let body: {
    userId?: unknown;
    username?: unknown;
    roles?: unknown;
    permissionOverrides?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ code: "INVALID_JSON" }, { status: 400 });
  }

  const userId = typeof body.userId === "string" ? body.userId.trim() : "";
  const username = typeof body.username === "string" ? body.username.trim() : "";
  if (!userId || !username) {
    return NextResponse.json({ code: "MISSING_FIELDS" }, { status: 422 });
  }
  if (!/^[A-Za-z0-9_.-]{3,40}$/.test(username)) {
    return NextResponse.json({ code: "INVALID_USERNAME" }, { status: 422 });
  }

  const rolesRaw = Array.isArray(body.roles) ? body.roles : [];
  const roles = rolesRaw.filter((r): r is AdminRole => typeof r === "string" && isAdminRole(r));
  if (rolesRaw.length > 0 && roles.length !== rolesRaw.length) {
    return NextResponse.json({ code: "INVALID_ROLE" }, { status: 422 });
  }

  // No privilege escalation: the actor may only assign roles they hold, and
  // only a super_admin may mint another super_admin.
  const actorRoles = new Set(principal.roles);
  const isSuper = actorRoles.has("super_admin");
  for (const r of roles) {
    if (r === "super_admin" && !isSuper) {
      return NextResponse.json({ code: "CANNOT_GRANT_SUPER_ADMIN" }, { status: 403 });
    }
    if (!isSuper && !actorRoles.has(r)) {
      return NextResponse.json({ code: "CANNOT_GRANT_ROLE" }, { status: 403 });
    }
  }

  const overrides: PermissionOverride[] = Array.isArray(body.permissionOverrides)
    ? body.permissionOverrides
        .filter(
          (o): o is { permissionKey: string; granted: boolean } =>
            typeof o === "object" &&
            o !== null &&
            typeof (o as { permissionKey?: unknown }).permissionKey === "string" &&
            typeof (o as { granted?: unknown }).granted === "boolean",
        )
        .map((o) => ({ permissionKey: o.permissionKey, granted: o.granted }))
    : [];

  // No privilege escalation via overrides: the actor may only grant a permission
  // they themselves hold (mirrors the permissions-matrix route). Without this, a
  // delegator could hand a new admin any override regardless of their own grant.
  const actorPerms = effectivePermissions(principal.roles, principal.permissionOverrides);
  for (const o of overrides) {
    if (o.granted && !actorPerms.has(o.permissionKey as never)) {
      return NextResponse.json({ code: "CANNOT_GRANT_PERMISSION" }, { status: 403 });
    }
  }

  // The platform user lives in the web process; verify existence through the
  // bridge so the admin app never trusts a client-supplied id.
  const result = await provisionAdmin({
    userId,
    username,
    roles: roles.length > 0 ? roles : undefined,
    permissionOverrides: overrides,
    actorId: principal.adminId,
    userExists: async (id) => {
      const users = await bridgeGet<{ rows: Array<{ id: string; status: string }> }>(
        "/api/internal/admin/users",
      );
      if (!users.ok) return false;
      return (users.data.rows ?? []).some((u) => u.id === id && u.status !== "deleted");
    },
  });

  if (!result.ok) {
    const status =
      result.reason === "user_not_found"
        ? 404
        : result.reason === "already_admin" || result.reason === "username_taken"
          ? 409
          : 422;
    return NextResponse.json({ code: result.reason.toUpperCase() }, { status });
  }

  return NextResponse.json({
    ok: true,
    admin: {
      id: result.admin.id,
      username: result.admin.username,
      roles: result.admin.roles,
      status: result.admin.status,
      userId: result.admin.userId,
    },
    // Returned ONCE. The Super Admin must deliver this out-of-band.
    temporaryCredential: result.temporaryCredential,
  });
}
