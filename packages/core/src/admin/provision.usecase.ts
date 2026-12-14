import { randomBytes } from "node:crypto";
import { devGetUser, devListUsers } from "../auth/dev-store";
import { devFindAdminByUserId } from "./dev-store";
import { hashPassword } from "./password";
import {
  createAdminAccount,
  findAdminByUserId,
  findAdminByUsername,
  setAdminPermissionOverrides,
  updateAdminStatus,
  type AdminAccount,
} from "./repository";
import {
  ADMIN_PERMISSIONS,
  isAdminRole,
  type AdminPermission,
  type AdminRole,
  type PermissionOverride,
} from "./permissions";

/**
 * Admin provisioning (task #27).
 *
 * The platform `user` app is the ONLY place to register. This module lets a
 * Super Admin turn an EXISTING platform user into an admin identity — never a
 * duplicate user record. The new admin starts `invited` with a one-time
 * temporary credential (stored only as a hash) and a read-only permission set;
 * the Super Admin then grants individual permissions via overrides.
 *
 * Security notes:
 *  - The temporary credential is generated server-side and returned ONCE to the
 *    caller (the Super Admin) for delivery. It is never stored in plaintext and
 *    cannot be recovered from the DB.
 *  - Only one admin identity may exist per platform user.
 *  - The bootstrap admin (no platform user) is never provisioned through here.
 */

export interface ProvisionableUser {
  id: string;
  displayName: string | null;
  role: "user" | "curator" | "admin";
  /** Already an admin identity? (then it cannot be provisioned again) */
  isAdmin: boolean;
}

/** A raw platform-user row as delivered by the bridge (identity-safe). */
export interface PlatformUserRow {
  id: string;
  displayName: string | null;
  role: "user" | "curator" | "admin";
  status: "active" | "suspended" | "deleted";
}

/**
 * Filter a list of platform users down to provisionable candidates. Pure: the
 * caller supplies the rows (from the in-process dev store in tests, or from the
 * web bridge in the admin app), so this stays free of a direct DB import and
 * works identically in both processes.
 */
export function filterProvisionableUsers(
  users: readonly PlatformUserRow[],
  query: string,
): ProvisionableUser[] {
  const q = query.trim().toLowerCase();
  const out: ProvisionableUser[] = [];
  for (const u of users) {
    if (u.status === "deleted") continue;
    const name = (u.displayName ?? "").toLowerCase();
    const idMatch = u.id.toLowerCase().includes(q);
    const nameMatch = q === "" || name.includes(q);
    if (!idMatch && !nameMatch) continue;
    out.push({
      id: u.id,
      displayName: u.displayName,
      role: u.role,
      isAdmin: devFindAdminByUserId(u.id) !== null,
    });
  }
  return out.slice(0, 50);
}

/**
 * Search existing platform users to provision, using the in-process dev store.
 * Single-process dev + tests only; the admin app (separate process) uses
 * `filterProvisionableUsers` over rows fetched through the web bridge.
 */
export function searchProvisionableUsersDev(query: string): ProvisionableUser[] {
  const rows: PlatformUserRow[] = devListUsers().map((u) => ({
    id: u.id,
    displayName: u.displayName,
    role: u.role,
    status: u.status,
  }));
  return filterProvisionableUsers(rows, query);
}

export interface ProvisionAdminInput {
  /** Existing platform user id to provision. */
  userId: string;
  /** Login username for the new admin identity (unique). */
  username: string;
  /** Roles to assign. Defaults to ["viewer"] (read-only). */
  roles?: AdminRole[];
  /** Initial permission overrides (grant/revoke on top of roles). */
  permissionOverrides?: PermissionOverride[];
  /** The acting Super Admin (for audit; must hold admins.create). */
  actorId: string;
  /**
   * Resolve whether the platform user exists. The admin process (3001) does not
   * hold the platform user store — real users live in the web process (3000) —
   * so the route injects a bridge-backed resolver. Defaults to the in-process
   * dev store (used by tests and single-process dev).
   */
  userExists?: (userId: string) => Promise<boolean>;
}

export type ProvisionAdminResult =
  | {
      ok: true;
      admin: AdminAccount;
      /** One-time temporary credential — return to the Super Admin ONCE. */
      temporaryCredential: string;
    }
  | { ok: false; reason: "user_not_found" | "already_admin" | "username_taken" | "invalid_role" };

/** Generate a strong, human-transcribable temporary credential. */
function generateTemporaryCredential(): string {
  // 18 random bytes → 24 base64url chars; prefix keeps it recognisable.
  return `PC-${randomBytes(18).toString("base64url")}`;
}

/**
 * Provision an admin identity from an existing platform user.
 *
 * The caller (route) must have already verified the actor holds `admins.create`.
 * This function enforces the data invariants: the user exists, is not already an
 * admin, the username is free, and every role is valid.
 */
export async function provisionAdmin(input: ProvisionAdminInput): Promise<ProvisionAdminResult> {
  const exists = input.userExists
    ? await input.userExists(input.userId)
    : (() => {
        const u = devGetUser(input.userId);
        return Boolean(u && u.status !== "deleted");
      })();
  if (!exists) return { ok: false, reason: "user_not_found" };

  if (await findAdminByUserId(input.userId)) return { ok: false, reason: "already_admin" };
  if (await findAdminByUsername(input.username)) return { ok: false, reason: "username_taken" };

  const roles = input.roles && input.roles.length > 0 ? input.roles : (["viewer"] as AdminRole[]);
  if (!roles.every(isAdminRole)) return { ok: false, reason: "invalid_role" };

  // Filter overrides to known permission keys only.
  const known = new Set<string>(ADMIN_PERMISSIONS);
  const overrides = (input.permissionOverrides ?? []).filter((o) => known.has(o.permissionKey));

  const temporaryCredential = generateTemporaryCredential();
  const tempCredentialHash = await hashPassword(temporaryCredential);

  const admin = await createAdminAccount({
    username: input.username,
    // Placeholder hash: the admin cannot log in until they set a real password
    // during first-run setup. We store the temp credential hash separately.
    passwordHash: await hashPassword(randomBytes(32).toString("hex")),
    mustChangePassword: true,
    mfaEnabled: false,
    roles,
    userId: input.userId,
    tempCredentialHash,
    status: "invited",
    permissionOverrides: overrides,
  });

  return { ok: true, admin, temporaryCredential };
}

/**
 * Replace an admin's permission overrides. The caller must hold `admins.edit`
 * and must not be able to widen their own access beyond what they hold (the
 * route enforces the actor's own permission ceiling).
 */
export async function updateAdminPermissions(
  adminId: string,
  overrides: PermissionOverride[],
): Promise<void> {
  const known = new Set<string>(ADMIN_PERMISSIONS);
  const clean = overrides.filter((o) => known.has(o.permissionKey));
  await setAdminPermissionOverrides(adminId, clean);
}

/** Suspend or reactivate an admin identity. */
export async function setAdminSuspended(adminId: string, suspended: boolean): Promise<void> {
  await updateAdminStatus(adminId, { status: suspended ? "suspended" : "active" });
}

/** The full permission catalog, grouped for the matrix UI. */
export function permissionCatalog(): { key: AdminPermission; group: string }[] {
  return ADMIN_PERMISSIONS.map((key) => ({
    key,
    // Keys are `admin.<domain>.<action>`; the domain is the second segment.
    group: key.split(".")[1] ?? "other",
  }));
}
