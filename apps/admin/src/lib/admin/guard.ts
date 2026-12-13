import { redirect } from "next/navigation";
import { effectivePermissions, type AdminPermission } from "@planchie/core/admin";
import { getCurrentAdmin } from "./session";

/**
 * Server-side page guard. Resolves the admin principal and asserts a
 * permission before a page renders. This is the page-level half of defense in
 * depth — the API and the data bridge re-check independently. A missing
 * permission redirects to the dashboard rather than rendering an empty page.
 *
 * Permissions are resolved from the roles PLUS the admin's per-admin overrides
 * (task #27), so a read-only admin granted one extra permission sees exactly
 * that one extra surface.
 */
export async function requirePermission(permission: AdminPermission) {
  const principal = await getCurrentAdmin();
  if (!principal) redirect("/login");
  if (principal.mustChangePassword) redirect("/setup");

  const permissions = effectivePermissions(principal.roles, principal.permissionOverrides);
  if (!permissions.has(permission)) redirect("/dashboard");

  return { principal, permissions };
}

/** Resolve the principal + permission set without asserting a specific one. */
export async function currentAdminContext() {
  const principal = await getCurrentAdmin();
  if (!principal) redirect("/login");
  if (principal.mustChangePassword) redirect("/setup");
  return {
    principal,
    permissions: effectivePermissions(principal.roles, principal.permissionOverrides),
  };
}
