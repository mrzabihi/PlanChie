import { NextResponse } from "next/server";
import {
  ADMIN_PERMISSIONS,
  effectivePermissions,
  findAdminById,
  updateAdminPermissions,
  type PermissionOverride,
} from "@planchie/core/admin";
import { getCurrentAdmin } from "@/lib/admin/session";
import { guardOrigin } from "@/lib/admin/origin-guard";

/**
 * PUT /api/staff/[id]/permissions
 *
 * Replace an admin's per-admin permission overrides. Body:
 *   { overrides: Array<{ permissionKey, granted }> }
 *
 * Requires `admin.account.edit`. Guards:
 *  - the target must exist (404 otherwise, never 403 — no id probing);
 *  - the actor cannot grant a permission they do not themselves hold (no
 *    privilege escalation through the matrix);
 *  - the super_admin's own permissions are immutable here (protect the one
 *    Super Admin from demotion).
 */
export const dynamic = "force-dynamic";

export async function PUT(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const csrf = guardOrigin(request);
  if (csrf) return csrf;
  const principal = await getCurrentAdmin();
  if (!principal) {
    return NextResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 });
  }
  const actorPerms = effectivePermissions(principal.roles, principal.permissionOverrides);
  if (!actorPerms.has("admin.account.role.assign")) {
    return NextResponse.json({ code: "FORBIDDEN" }, { status: 403 });
  }

  const { id } = await ctx.params;
  const target = await findAdminById(id);
  if (!target) {
    return NextResponse.json({ code: "NOT_FOUND" }, { status: 404 });
  }
  if (target.roles.includes("super_admin")) {
    return NextResponse.json({ code: "SUPER_ADMIN_IMMUTABLE" }, { status: 409 });
  }

  let body: { overrides?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ code: "INVALID_JSON" }, { status: 400 });
  }
  if (!Array.isArray(body.overrides)) {
    return NextResponse.json({ code: "INVALID_BODY" }, { status: 422 });
  }

  const known = new Set<string>(ADMIN_PERMISSIONS);
  const overrides: PermissionOverride[] = [];
  for (const raw of body.overrides) {
    if (
      typeof raw !== "object" ||
      raw === null ||
      typeof (raw as { permissionKey?: unknown }).permissionKey !== "string" ||
      typeof (raw as { granted?: unknown }).granted !== "boolean"
    ) {
      return NextResponse.json({ code: "INVALID_OVERRIDE" }, { status: 422 });
    }
    const o = raw as { permissionKey: string; granted: boolean };
    if (!known.has(o.permissionKey)) {
      return NextResponse.json({ code: "UNKNOWN_PERMISSION" }, { status: 422 });
    }
    // No escalation: cannot grant a permission the actor lacks.
    if (o.granted && !actorPerms.has(o.permissionKey as never)) {
      return NextResponse.json({ code: "CANNOT_GRANT_PERMISSION" }, { status: 403 });
    }
    overrides.push({ permissionKey: o.permissionKey, granted: o.granted });
  }

  await updateAdminPermissions(id, overrides);
  return NextResponse.json({ ok: true, overrides });
}
