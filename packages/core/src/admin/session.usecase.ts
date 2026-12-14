import { and, eq, gt, isNull } from "drizzle-orm";
import { adminSession, db } from "@planchie/db";
import { generateToken, sha256 } from "../auth/crypto";
import {
  devCreateAdminSession,
  devFindAdminById,
  devFindAdminSession,
  devRevokeAdminSession,
  devRevokeAllAdminSessions,
  devTouchAdminSession,
  isAdminDevMode,
} from "./dev-store";
import { findAdminById } from "./repository";
import type { AdminRole, PermissionOverride } from "./permissions";

/**
 * Admin session management — independent from the public session (owner
 * requirement). Same design as `auth/session.usecase.ts` (opaque token, only
 * its SHA-256 stored, absolute + idle timeout, rotation on credential change)
 * but with a much shorter TTL: an admin session is a higher-value target.
 */

// SEC-H4 (backlog S06): an admin session is a high-value target, so it is
// short-lived — 8h absolute, 15 min idle. Both are enforced on every validate.
export const ADMIN_SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8h absolute
export const ADMIN_IDLE_TTL_MS = 15 * 60 * 1000; // 15 min idle

export interface CreatedAdminSession {
  token: string;
  expiresAt: Date;
}

export interface AdminSessionPrincipal {
  adminId: string;
  sessionId: string;
  username: string;
  roles: AdminRole[];
  /** Per-admin permission overrides (grant/revoke on top of roles). */
  permissionOverrides: PermissionOverride[];
  mustChangePassword: boolean;
}

export async function createAdminSession(
  adminId: string,
  meta: { userAgent?: string | null; ipHash?: string | null } = {},
): Promise<CreatedAdminSession> {
  const token = generateToken();
  const sessionHash = sha256(token);
  const expiresAt = new Date(Date.now() + ADMIN_SESSION_TTL_MS);

  if (isAdminDevMode()) {
    devCreateAdminSession({ adminId, sessionHash, expiresAt: expiresAt.getTime() });
    return { token, expiresAt };
  }

  await db.insert(adminSession).values({
    adminId,
    sessionHash,
    userAgent: meta.userAgent ?? null,
    ipHash: meta.ipHash ?? null,
    expiresAt,
  });
  return { token, expiresAt };
}

export async function validateAdminSession(token: string): Promise<AdminSessionPrincipal | null> {
  const sessionHash = sha256(token);

  if (isAdminDevMode()) {
    const session = devFindAdminSession(sessionHash);
    if (!session || session.revokedAt !== null || session.expiresAt <= Date.now()) return null;
    if (Date.now() - session.lastSeenAt > ADMIN_IDLE_TTL_MS) {
      devRevokeAdminSession(sessionHash);
      return null;
    }
    devTouchAdminSession(sessionHash);
    const account = devFindAdminById(session.adminId);
    if (!account || account.status !== "active") return null;
    return {
      adminId: account.id,
      sessionId: session.id,
      username: account.username,
      roles: account.roles,
      permissionOverrides: account.permissionOverrides,
      mustChangePassword: account.mustChangePassword,
    };
  }

  const [row] = await db
    .select()
    .from(adminSession)
    .where(
      and(
        eq(adminSession.sessionHash, sessionHash),
        isNull(adminSession.revokedAt),
        gt(adminSession.expiresAt, new Date()),
      ),
    )
    .limit(1);
  if (!row) return null;

  if (Date.now() - row.lastSeenAt.getTime() > ADMIN_IDLE_TTL_MS) {
    await db.update(adminSession).set({ revokedAt: new Date() }).where(eq(adminSession.id, row.id));
    return null;
  }
  await db.update(adminSession).set({ lastSeenAt: new Date() }).where(eq(adminSession.id, row.id));

  const account = await findAdminById(row.adminId);
  if (!account || account.status !== "active") return null;
  return {
    adminId: account.id,
    sessionId: row.id,
    username: account.username,
    roles: account.roles,
    permissionOverrides: account.permissionOverrides,
    mustChangePassword: account.mustChangePassword,
  };
}

export async function revokeAdminSession(token: string): Promise<void> {
  const sessionHash = sha256(token);
  if (isAdminDevMode()) {
    devRevokeAdminSession(sessionHash);
    return;
  }
  await db
    .update(adminSession)
    .set({ revokedAt: new Date() })
    .where(and(eq(adminSession.sessionHash, sessionHash), isNull(adminSession.revokedAt)));
}

export async function revokeAllAdminSessions(adminId: string): Promise<void> {
  if (isAdminDevMode()) {
    devRevokeAllAdminSessions(adminId);
    return;
  }
  await db
    .update(adminSession)
    .set({ revokedAt: new Date() })
    .where(and(eq(adminSession.adminId, adminId), isNull(adminSession.revokedAt)));
}
