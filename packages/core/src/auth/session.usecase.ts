import { and, eq, gt, isNull } from "drizzle-orm";
import { db, session, user } from "@planchie/db";
import { Errors } from "@planchie/shared";
import { generateToken, sha256 } from "./crypto";
import {
  devCreateSession,
  devDeleteUser,
  devFindSession,
  devGetUser,
  devRevokeAllSessions,
  devRevokeSession,
  devTouchSession,
  isDevAuthMode,
} from "./dev-store";

/**
 * Session management. ADR-0003.
 * - Token is random; only its SHA-256 hash is stored.
 * - Absolute + idle timeout; rotation on sensitive change.
 * - Revocation on logout / account deletion.
 *
 * Local development without a database: when `isDevAuthMode()` is true, the
 * flow runs against an in-memory store. Production always uses the database.
 */

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days absolute
const IDLE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days idle

export interface CreatedSession {
  token: string;
  expiresAt: Date;
}

export async function createSession(
  userId: string,
  meta: { userAgent?: string; ipHash?: string } = {},
): Promise<CreatedSession> {
  const token = generateToken();
  const sessionHash = sha256(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  if (isDevAuthMode()) {
    devCreateSession({ userId, sessionHash, expiresAt: expiresAt.getTime() });
    return { token, expiresAt };
  }

  await db.insert(session).values({
    userId,
    sessionHash,
    userAgent: meta.userAgent ?? null,
    ipHash: meta.ipHash ?? null,
    expiresAt,
  });

  return { token, expiresAt };
}

export interface SessionUser {
  userId: string;
  sessionId: string;
  /** R2: 'user' | 'curator' | 'admin' — dev sessions are plain users. */
  role: string;
  /** SE01: curator category scoping; NULL = reviews everything. */
  reviewWorlds: string[] | null;
}

/** Validate a raw token; returns the user or null. Updates lastSeenAt (idle). */
export async function validateSession(token: string): Promise<SessionUser | null> {
  const sessionHash = sha256(token);

  if (isDevAuthMode()) {
    const s = devFindSession(sessionHash);
    if (!s) return null;
    if (s.revokedAt !== null) return null;
    if (s.expiresAt <= Date.now()) return null;
    const u = devGetUser(s.userId);
    if (!u || u.status !== "active") return null;
    if (Date.now() - s.lastSeenAt > IDLE_TTL_MS) {
      devRevokeSession(sessionHash);
      return null;
    }
    devTouchSession(sessionHash);
    // Dev users carry their own role (magazine demo seeds curator/admin) —
    // production reads user.role from the DB below.
    return { userId: s.userId, sessionId: s.id, role: u.role, reviewWorlds: u.reviewWorlds };
  }

  const [row] = await db
    .select({
      sessionId: session.id,
      userId: session.userId,
      lastSeenAt: session.lastSeenAt,
      userStatus: user.status,
      userRole: user.role,
      reviewWorlds: user.reviewWorlds,
    })
    .from(session)
    .innerJoin(user, eq(user.id, session.userId))
    .where(
      and(
        eq(session.sessionHash, sessionHash),
        isNull(session.revokedAt),
        gt(session.expiresAt, new Date()),
      ),
    )
    .limit(1);

  if (!row) return null;
  if (row.userStatus !== "active") return null;

  // idle timeout
  if (Date.now() - row.lastSeenAt.getTime() > IDLE_TTL_MS) {
    await db.update(session).set({ revokedAt: new Date() }).where(eq(session.id, row.sessionId));
    return null;
  }

  await db.update(session).set({ lastSeenAt: new Date() }).where(eq(session.id, row.sessionId));
  return { userId: row.userId, sessionId: row.sessionId, role: row.userRole, reviewWorlds: row.reviewWorlds };
}

export async function revokeSession(token: string): Promise<void> {
  const sessionHash = sha256(token);

  if (isDevAuthMode()) {
    devRevokeSession(sessionHash);
    return;
  }

  await db.update(session).set({ revokedAt: new Date() }).where(eq(session.sessionHash, sessionHash));
}

export async function revokeAllSessions(userId: string): Promise<void> {
  if (isDevAuthMode()) {
    devRevokeAllSessions(userId);
    return;
  }

  await db
    .update(session)
    .set({ revokedAt: new Date() })
    .where(and(eq(session.userId, userId), isNull(session.revokedAt)));
}

/** D8: account deletion = immediate soft-delete + session revoke. */
export async function deleteAccount(userId: string): Promise<void> {
  if (isDevAuthMode()) {
    devDeleteUser(userId);
    devRevokeAllSessions(userId);
    return;
  }

  await db
    .update(user)
    .set({ status: "deleted", deletedAt: new Date() })
    .where(eq(user.id, userId));
  await revokeAllSessions(userId);
}

export function assertAuthenticated(userId: string | null): asserts userId is string {
  if (!userId) throw Errors.unauthenticated();
}
