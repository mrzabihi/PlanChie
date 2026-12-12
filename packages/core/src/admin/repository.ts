import { eq } from "drizzle-orm";
import { adminAccount, adminAccountRole, db } from "@planchie/db";
import { decryptTotpSecret, encryptTotpSecret } from "./encryption";
import {
  devFindAdminById,
  devFindAdminByUsername,
  devUpdateAdminAccount,
  devUpsertAdminAccount,
  devId,
  isAdminDevMode,
  type DevAdminAccount,
} from "./dev-store";
import { isAdminRole, type AdminRole } from "./permissions";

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
  status: "active" | "suspended";
  roles: AdminRole[];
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
    createdAt: account.createdAt,
  };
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
    status: row.status as "active" | "suspended",
    roles: await rolesForAdmin(row.id),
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
    status: row.status as "active" | "suspended",
    roles: await rolesForAdmin(row.id),
    createdAt: row.createdAt.getTime(),
  };
}

export interface CreateAdminAccountInput {
  username: string;
  passwordHash: string;
  mustChangePassword: boolean;
  mfaEnabled: boolean;
  roles: AdminRole[];
}

export async function createAdminAccount(input: CreateAdminAccountInput): Promise<AdminAccount> {
  if (isAdminDevMode()) {
    const account: DevAdminAccount = {
      id: devId(),
      username: input.username,
      passwordHash: input.passwordHash,
      totpSecret: null,
      mustChangePassword: input.mustChangePassword,
      mfaEnabled: input.mfaEnabled,
      status: "active",
      roles: input.roles,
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
    })
    .returning();
  if (!row) throw new Error("admin account insert failed");

  for (const role of input.roles) {
    await db.insert(adminAccountRole).values({ adminId: row.id, roleKey: role });
  }

  return {
    id: row.id,
    username: row.username,
    passwordHash: row.passwordHash,
    totpSecret: null,
    mustChangePassword: row.mustChangePassword,
    mfaEnabled: row.mfaEnabled,
    status: row.status as "active" | "suspended",
    roles: input.roles,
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
