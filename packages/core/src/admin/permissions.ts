/**
 * Admin RBAC — permission model (Admin Control Center, Phase 1).
 *
 * The public platform gates admin on a single `user.role === "admin"`; the
 * Admin CC moves to a fine-grained **permission** model: a role expands to a
 * set of permissions, and every admin route/command checks a permission (not a
 * role string) server-side. This module is pure — no IO, no env — so it is
 * shared by the dev store, the DB path, and the apps/admin route guards.
 *
 * Sensitive actions are marked `MAKER_CHECKER` (two distinct admins must
 * approve). `can()` never honors a wildcard that a role does not explicitly
 * list; super_admin is the only role granted every permission.
 */

export const ADMIN_ROLES = [
  "super_admin",
  "finance_officer",
  "content_editor",
  "support_agent",
  "viewer",
] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export function isAdminRole(value: string): value is AdminRole {
  return (ADMIN_ROLES as readonly string[]).includes(value);
}

/** The full permission catalog (grouped by admin module). */
export const ADMIN_PERMISSIONS = [
  // account & security
  "admin.account.read",
  "admin.account.write",
  "admin.account.role.assign",
  "admin.session.read",
  "admin.security.read",
  // marketplace
  "admin.user.read",
  "admin.user.suspend",
  "admin.user.rename",
  "admin.user.rename_short",
  // Create a user from the admin panel (directive §5). Creation is NOT
  // verification: a manually entered phone/email is unverified until the
  // owner completes the normal OTP flow, and no shared default password is
  // ever issued. Privileged roles still go through `admin.account.role.assign`
  // (maker-checker), never through this permission.
  "admin.user.create",
  // Group (channel) management from the admin panel (directive §5).
  "admin.group.manage",
  // Invitation management from the admin panel (directive §5).
  "admin.invite.manage",
  // Calendar / session scheduling from the admin panel (directive §5).
  "admin.calendar.manage",
  "admin.plan.read",
  "admin.plan.moderate",
  "admin.plan.cancel",
  // Permanent purge of dependency-free sample data (directive §6): a separate,
  // stricter permission — never implied by moderate.
  "admin.plan.purge",
  "admin.order.read",
  "admin.order.refund",
  "admin.ticket.read",
  "admin.complaint.read",
  "admin.complaint.respond",
  // finance
  "admin.finance.read",
  "admin.finance.ledger.read",
  "admin.finance.refund",
  "admin.finance.settle",
  // content
  "admin.content.read",
  "admin.content.write",
  "admin.content.publish",
  // communications
  "admin.comms.read",
  "admin.comms.send",
  // product
  "admin.flag.read",
  "admin.flag.write",
  // reporting
  "admin.report.read",
  // observability
  "admin.logs.read",
] as const;
export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];

/**
 * Permissions that require maker-checker: a second, distinct admin must approve
 * before the action is applied. These are the money/membership/permission
 * state changes non-negotiable #10 refuses to let any single actor flip.
 */
export const MAKER_CHECKER_PERMISSIONS: readonly AdminPermission[] = [
  "admin.account.role.assign",
  "admin.user.suspend",
  "admin.order.refund",
  "admin.finance.refund",
  "admin.finance.settle",
  "admin.flag.write",
];

/** Read-only permissions across every module. */
const READ_PERMISSIONS: readonly AdminPermission[] = [
  "admin.account.read",
  "admin.session.read",
  "admin.security.read",
  "admin.user.read",
  "admin.plan.read",
  "admin.order.read",
  "admin.ticket.read",
  "admin.complaint.read",
  "admin.finance.read",
  "admin.finance.ledger.read",
  "admin.content.read",
  "admin.comms.read",
  "admin.flag.read",
  "admin.report.read",
  "admin.logs.read",
];

const ROLE_PERMISSIONS: Record<AdminRole, readonly AdminPermission[]> = {
  super_admin: ADMIN_PERMISSIONS,
  finance_officer: [
    "admin.account.read",
    "admin.session.read",
    "admin.security.read",
    "admin.user.read",
    "admin.plan.read",
    "admin.order.read",
    "admin.order.refund",
    "admin.ticket.read",
    "admin.complaint.read",
    "admin.finance.read",
    "admin.finance.ledger.read",
    "admin.finance.refund",
    "admin.finance.settle",
    "admin.report.read",
    "admin.logs.read",
  ],
  content_editor: [
    "admin.account.read",
    "admin.plan.read",
    "admin.user.read",
    "admin.content.read",
    "admin.content.write",
    "admin.content.publish",
    "admin.comms.read",
    "admin.flag.read",
    "admin.report.read",
  ],
  support_agent: [
    "admin.account.read",
    "admin.user.read",
    "admin.user.rename",
    // Support is the role that opens accounts on a member's behalf. The
    // permission only creates a plain `user` account with an unverified
    // contact — it can never assign a privileged role (that stays behind
    // `admin.account.role.assign`, maker-checker).
    "admin.user.create",
    "admin.plan.read",
    "admin.order.read",
    "admin.ticket.read",
    "admin.complaint.read",
    "admin.complaint.respond",
    "admin.comms.read",
    "admin.comms.send",
  ],
  viewer: READ_PERMISSIONS,
};

/** The permission set a role expands to. */
export function permissionsForRole(role: AdminRole): ReadonlySet<AdminPermission> {
  return new Set(ROLE_PERMISSIONS[role]);
}

/** Does `role` hold `permission`? (pure, server-side check) */
export function can(role: AdminRole, permission: AdminPermission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

/** Does `role` hold ANY of `permissions`? */
export function canAny(role: AdminRole, permissions: readonly AdminPermission[]): boolean {
  const granted = permissionsForRole(role);
  return permissions.some((p) => granted.has(p));
}

/** Is this permission a maker-checker (dual-approval) action? */
export function isMakerChecker(permission: AdminPermission): boolean {
  return (MAKER_CHECKER_PERMISSIONS as readonly string[]).includes(permission);
}

/** Every permission granted to a set of roles (union). */
export function permissionsForRoles(roles: readonly AdminRole[]): ReadonlySet<AdminPermission> {
  const out = new Set<AdminPermission>();
  for (const role of roles) {
    for (const p of permissionsForRole(role)) out.add(p);
  }
  return out;
}

/** Check a permission against a list of roles (server route guards use this). */
export function rolesCan(
  roles: readonly AdminRole[],
  permission: AdminPermission,
): boolean {
  return roles.some((role) => can(role, permission));
}

/** A single per-admin override row (mirrors `admin_account_permission`). */
export interface PermissionOverride {
  permissionKey: string;
  granted: boolean;
}

/**
 * Resolve the effective permission set for an admin: the union of their roles'
 * permissions, then apply per-admin overrides (grant adds, revoke removes).
 * Overrides are the mechanism for "start read-only, grant individually" — a
 * `viewer` role plus a `granted: true` row for one write permission yields
 * exactly that one write permission and nothing more.
 *
 * Unknown permission keys in overrides are ignored (they can only ever be
 * values from the catalog, but a stale row must not widen access).
 */
export function effectivePermissions(
  roles: readonly AdminRole[],
  overrides: readonly PermissionOverride[] = [],
): ReadonlySet<AdminPermission> {
  const out = new Set<AdminPermission>(permissionsForRoles(roles));
  const known = new Set<string>(ADMIN_PERMISSIONS);
  for (const o of overrides) {
    if (!known.has(o.permissionKey)) continue;
    const key = o.permissionKey as AdminPermission;
    if (o.granted) out.add(key);
    else out.delete(key);
  }
  return out;
}

/** Is `permission` in the effective set for these roles + overrides? */
export function canWithOverrides(
  roles: readonly AdminRole[],
  overrides: readonly PermissionOverride[],
  permission: AdminPermission,
): boolean {
  return effectivePermissions(roles, overrides).has(permission);
}
