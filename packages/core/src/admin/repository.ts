import { and, eq, isNull, lt, or } from "drizzle-orm";
import {
  adminAccount,
  adminAccountPermission,
  adminAccountRole,
  adminRecoveryCode,
  db,
} from "@planchie/db";
import { decryptTotpSecret, encryptTotpSecret } from "./encryption";
import {
  devCountUnusedRecoveryCodes,
  devFindAdminById,
  devFindAdminByUserId,
  devFindAdminByUsername,
  devFindUnusedRecoveryCode,
  devListAdminAccounts,
  devMarkRecoveryCodeUsed,
  devReplaceRecoveryCodes,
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
  /** Highest accepted TOTP step (SEC-H1). Null until the first MFA login. */
  lastTotpStep: number | null;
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
    lastTotpStep: account.lastTotpStep,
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
    lastTotpStep: row.lastTotpStep ?? null,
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
    lastTotpStep: row.lastTotpStep ?? null,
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
      lastTotpStep: null,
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
    lastTotpStep: null,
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

/**
 * Atomically record the highest accepted TOTP step for an admin (SEC-H1).
 *
 * Returns true if the step was accepted (it is strictly greater than the stored
 * value), false if it is a replay (≤ stored). The DB branch uses a conditional
 * UPDATE so two concurrent logins with the same code cannot both succeed.
 */
export async function recordTotpStep(adminId: string, step: number): Promise<boolean> {
  if (isAdminDevMode()) {
    const account = devFindAdminById(adminId);
    if (!account) return false;
    if (account.lastTotpStep !== null && step <= account.lastTotpStep) return false;
    devUpdateAdminAccount(adminId, { lastTotpStep: step });
    return true;
  }
  // Conditional update: only advance if the new step is strictly greater.
  const updated = await db
    .update(adminAccount)
    .set({ lastTotpStep: step, updatedAt: new Date() })
    .where(
      and(
        eq(adminAccount.id, adminId),
        or(isNull(adminAccount.lastTotpStep), lt(adminAccount.lastTotpStep, step)),
      ),
    )
    .returning({ id: adminAccount.id });
  return updated.length > 0;
}

/** Replace all recovery codes for an admin with a fresh set of hashes (SEC-H2). */
export async function replaceRecoveryCodes(adminId: string, codeHashes: string[]): Promise<void> {
  if (isAdminDevMode()) {
    devReplaceRecoveryCodes(adminId, codeHashes);
    return;
  }
  await db.delete(adminRecoveryCode).where(eq(adminRecoveryCode.adminId, adminId));
  if (codeHashes.length > 0) {
    await db
      .insert(adminRecoveryCode)
      .values(codeHashes.map((codeHash) => ({ adminId, codeHash })));
  }
}

/**
 * Consume a recovery code: if an unused code with this hash exists for the
 * admin, mark it used and return true. Single-use is enforced by the
 * `used_at IS NULL` predicate in the conditional update.
 */
export async function consumeRecoveryCode(adminId: string, codeHash: string): Promise<boolean> {
  if (isAdminDevMode()) {
    const code = devFindUnusedRecoveryCode(adminId, codeHash);
    if (!code) return false;
    devMarkRecoveryCodeUsed(code.id);
    return true;
  }
  const updated = await db
    .update(adminRecoveryCode)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(adminRecoveryCode.adminId, adminId),
        eq(adminRecoveryCode.codeHash, codeHash),
        isNull(adminRecoveryCode.usedAt),
      ),
    )
    .returning({ id: adminRecoveryCode.id });
  return updated.length > 0;
}

/** Count an admin's remaining unused recovery codes. */
export async function countUnusedRecoveryCodes(adminId: string): Promise<number> {
  if (isAdminDevMode()) return devCountUnusedRecoveryCodes(adminId);
  const rows = await db
    .select({ id: adminRecoveryCode.id })
    .from(adminRecoveryCode)
    .where(and(eq(adminRecoveryCode.adminId, adminId), isNull(adminRecoveryCode.usedAt)));
  return rows.length;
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

/**
 * List every admin account (the staff directory). Dev store or Postgres —
 * the production branch reads the real `admin_account` table so the staff page
 * is not an empty stub when a database is configured.
 */
export async function listAdminAccounts(): Promise<AdminAccount[]> {
  if (isAdminDevMode()) {
    return devListAdminAccounts().map(toView);
  }
  const rows = await db.select().from(adminAccount);
  const accounts: AdminAccount[] = [];
  for (const row of rows) {
    accounts.push({
      id: row.id,
      username: row.username,
      passwordHash: row.passwordHash,
      totpSecret: row.totpSecretEnc ? decryptTotpSecret(row.totpSecretEnc) : null,
      lastTotpStep: row.lastTotpStep ?? null,
      mustChangePassword: row.mustChangePassword,
      mfaEnabled: row.mfaEnabled,
      status: row.status as "invited" | "active" | "suspended",
      roles: await rolesForAdmin(row.id),
      userId: row.userId,
      tempCredentialHash: row.tempCredentialHash,
      permissionOverrides: await overridesForAdmin(row.id),
      createdAt: row.createdAt.getTime(),
    });
  }
  return accounts;
}
