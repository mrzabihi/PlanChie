import { eq } from "drizzle-orm";
import { adminAccount, adminAccountPermission, adminAccountRole, db } from "@planchie/db";
import { decryptTotpSecret, encryptTotpSecret } from "./encryption";
import {
  devFindAdminById,
  devFindAdminByUserId,
  devFindAdminByUsername,
  devSetAdminPermissionOverrides,
  devUpdateAdminAccount,
  devUpsertAdminAccount,
  devId,
  isAdminDevMode,
  type DevAdminAccount,
} from "./dev-store";
import { isAdminRole, type AdminRole, type PermissionOverride } from "./permissions";

/**
 * Admin account repository — the single place that reads/writes admin
 * identity, with a dev (no-DB) branch and a production (Postgres) branch.
 * The production branch encrypts/decrypts the TOTP secret via `encryption.ts`.
 */

export interface AdminAccount {
  id: string;
  username: string;
  passwordHash: string;
  /** Decrypted view (prod) / raw in-memory value (dev). Never returned to clients. */
  totpSecret: string | null;
  mustChangePassword: boolean;
  mfaEnabled: boolean;
  status: "invited" | "active" | "suspended";
  roles: AdminRole[];
  /** Platform user this admin was provisioned from (null for bootstrap). */
  userId: string | null;
  /** One-time temporary credential hash (null once setup is complete). */
  tempCredentialHash: string | null;
  /** Per-admin permission overrides layered on top of the role set. */
  permissionOverrides: PermissionOverride[];
  createdAt: number;
}

function toView(account: DevAdminAccount): AdminAccount {
  return {
    id: account.id,
    username: account.username,
    passwordHash: account.passwordHash,
    totpSecret: account.totpSecret,
    mustChangePassword: account.mustChangePassword,
    mfaEnabled: account.mfaEnabled,
    status: account.status,
    roles: account.roles,
    userId: account.userId,
    tempCredentialHash: account.tempCredentialHash,
    permissionOverrides: account.permissionOverrides,
    createdAt: account.createdAt,
  };
}

async function overridesForAdmin(adminId: string): Promise<PermissionOverride[]> {
  if (isAdminDevMode()) return devFindAdminById(adminId)?.permissionOverrides ?? [];
  const rows = await db
    .select({
      permissionKey: adminAccountPermission.permissionKey,
      granted: adminAccountPermission.granted,
    })
    .from(adminAccountPermission)
    .where(eq(adminAccountPermission.adminId, adminId));
  return rows.map((r) => ({ permissionKey: r.permissionKey, granted: r.granted }));
}

async function rolesForAdmin(adminId: string): Promise<AdminRole[]> {
  if (isAdminDevMode()) return devFindAdminById(adminId)?.roles ?? [];
  const rows = await db
    .select({ roleKey: adminAccountRole.roleKey })
    .from(adminAccountRole)
    .where(eq(adminAccountRole.adminId, adminId));
  return rows.map((r) => r.roleKey).filter(isAdminRole);
}

export async function findAdminByUsername(username: string): Promise<AdminAccount | null> {
  if (isAdminDevMode()) {
    const account = devFindAdminByUsername(username);
    return account ? toView(account) : null;
  }

  const [row] = await db
    .select()
    .from(adminAccount)
    .where(eq(adminAccount.username, username))
    .limit(1);
  if (!row) return null;

  return {
    id: row.id,
    username: row.username,
    passwordHash: row.passwordHash,
    totpSecret: row.totpSecretEnc ? decryptTotpSecret(row.totpSecretEnc) : null,
    mustChangePassword: row.mustChangePassword,
    mfaEnabled: row.mfaEnabled,
    status: row.status as "invited" | "active" | "suspended",
    roles: await rolesForAdmin(row.id),
    userId: row.userId,
    tempCredentialHash: row.tempCredentialHash,
    permissionOverrides: await overridesForAdmin(row.id),
    createdAt: row.createdAt.getTime(),
  };
}

export async function findAdminById(id: string): Promise<AdminAccount | null> {
  if (isAdminDevMode()) {
    const account = devFindAdminById(id);
    return account ? toView(account) : null;
  }

  const [row] = await db.select().from(adminAccount).where(eq(adminAccount.id, id)).limit(1);
  if (!row) return null;

  return {
    id: row.id,
    username: row.username,
    passwordHash: row.passwordHash,
    totpSecret: row.totpSecretEnc ? decryptTotpSecret(row.totpSecretEnc) : null,
    mustChangePassword: row.mustChangePassword,
    mfaEnabled: row.mfaEnabled,
    status: row.status as "invited" | "active" | "suspended",
    roles: await rolesForAdmin(row.id),
    userId: row.userId,
    tempCredentialHash: row.tempCredentialHash,
    permissionOverrides: await overridesForAdmin(row.id),
    createdAt: row.createdAt.getTime(),
  };
}

/** Find the admin provisioned from a platform user (one admin per user). */
export async function findAdminByUserId(userId: string): Promise<AdminAccount | null> {
  if (isAdminDevMode()) {
    const account = devFindAdminByUserId(userId);
    return account ? toView(account) : null;
  }
  const [row] = await db
    .select()
    .from(adminAccount)
    .where(eq(adminAccount.userId, userId))
    .limit(1);
  if (!row) return null;
  return findAdminById(row.id);
}

export interface CreateAdminAccountInput {
  username: string;
  passwordHash: string;
  mustChangePassword: boolean;
  mfaEnabled: boolean;
  roles: AdminRole[];
  /** Platform user this admin is provisioned from (null for bootstrap). */
  userId?: string | null;
  /** One-time temporary credential hash (null when not invited). */
  tempCredentialHash?: string | null;
  /** Initial status; defaults to "active" (bootstrap). Provisioning uses "invited". */
  status?: "invited" | "active" | "suspended";
  /** Initial per-admin permission overrides. */
  permissionOverrides?: PermissionOverride[];
}

export async function createAdminAccount(input: CreateAdminAccountInput): Promise<AdminAccount> {
  const status = input.status ?? "active";
  const userId = input.userId ?? null;
  const tempCredentialHash = input.tempCredentialHash ?? null;
  const permissionOverrides = input.permissionOverrides ?? [];

  if (isAdminDevMode()) {
    const account: DevAdminAccount = {
      id: devId(),
      username: input.username,
      passwordHash: input.passwordHash,
      totpSecret: null,
      mustChangePassword: input.mustChangePassword,
      mfaEnabled: input.mfaEnabled,
      status,
      roles: input.roles,
      userId,
      tempCredentialHash,
      permissionOverrides,
      createdAt: Date.now(),
    };
    devUpsertAdminAccount(account);
    return toView(account);
  }

  const [row] = await db
    .insert(adminAccount)
    .values({
      username: input.username,
      passwordHash: input.passwordHash,
      mustChangePassword: input.mustChangePassword,
      mfaEnabled: input.mfaEnabled,
      status,
      userId,
      tempCredentialHash,
    })
    .returning();
  if (!row) throw new Error("admin account insert failed");

  for (const role of input.roles) {
    await db.insert(adminAccountRole).values({ adminId: row.id, roleKey: role });
  }
  for (const o of permissionOverrides) {
    await db
      .insert(adminAccountPermission)
      .values({ adminId: row.id, permissionKey: o.permissionKey, granted: o.granted });
  }

  return {
    id: row.id,
    username: row.username,
    passwordHash: row.passwordHash,
    totpSecret: null,
    mustChangePassword: row.mustChangePassword,
    mfaEnabled: row.mfaEnabled,
    status: row.status as "invited" | "active" | "suspended",
    roles: input.roles,
    userId: row.userId,
    tempCredentialHash: row.tempCredentialHash,
    permissionOverrides,
    createdAt: row.createdAt.getTime(),
  };
}

export interface UpdateAdminCredentialInput {
  passwordHash?: string;
  totpSecret?: string | null;
  mustChangePassword?: boolean;
  mfaEnabled?: boolean;
}

export async function updateAdminCredential(
  id: string,
  input: UpdateAdminCredentialInput,
): Promise<void> {
  if (isAdminDevMode()) {
    const patch: Partial<DevAdminAccount> = {};
    if (input.passwordHash !== undefined) patch.passwordHash = input.passwordHash;
    if (input.totpSecret !== undefined) patch.totpSecret = input.totpSecret;
    if (input.mustChangePassword !== undefined) patch.mustChangePassword = input.mustChangePassword;
    if (input.mfaEnabled !== undefined) patch.mfaEnabled = input.mfaEnabled;
    devUpdateAdminAccount(id, patch);
    return;
  }

  const patch: {
    passwordHash?: string;
    totpSecretEnc?: string | null;
    mustChangePassword?: boolean;
    mfaEnabled?: boolean;
  } = {};
  if (input.passwordHash !== undefined) patch.passwordHash = input.passwordHash;
  if (input.totpSecret !== undefined) {
    patch.totpSecretEnc = input.totpSecret ? encryptTotpSecret(input.totpSecret) : null;
  }
  if (input.mustChangePassword !== undefined) patch.mustChangePassword = input.mustChangePassword;
  if (input.mfaEnabled !== undefined) patch.mfaEnabled = input.mfaEnabled;
  await db.update(adminAccount).set(patch).where(eq(adminAccount.id, id));
}

/** Update an admin's status and/or clear the temporary credential. */
export async function updateAdminStatus(
  id: string,
  input: { status?: "invited" | "active" | "suspended"; clearTempCredential?: boolean },
): Promise<void> {
  if (isAdminDevMode()) {
    const patch: Partial<DevAdminAccount> = {};
    if (input.status !== undefined) patch.status = input.status;
    if (input.clearTempCredential) patch.tempCredentialHash = null;
    devUpdateAdminAccount(id, patch);
    return;
  }
  const patch: { status?: string; tempCredentialHash?: string | null } = {};
  if (input.status !== undefined) patch.status = input.status;
  if (input.clearTempCredential) patch.tempCredentialHash = null;
  await db.update(adminAccount).set(patch).where(eq(adminAccount.id, id));
}

/**
 * Replace an admin's permission overrides wholesale. Only rows that differ from
 * the role-derived default are meaningful, but we store exactly what is passed
 * so the matrix UI can round-trip. Unknown keys are filtered by the caller.
 */
export async function setAdminPermissionOverrides(
  adminId: string,
  overrides: PermissionOverride[],
): Promise<void> {
  if (isAdminDevMode()) {
    devSetAdminPermissionOverrides(adminId, overrides);
    return;
  }
  await db.delete(adminAccountPermission).where(eq(adminAccountPermission.adminId, adminId));
  if (overrides.length > 0) {
    await db.insert(adminAccountPermission).values(
      overrides.map((o) => ({
        adminId,
        permissionKey: o.permissionKey,
        granted: o.granted,
      })),
    );
  }
}
