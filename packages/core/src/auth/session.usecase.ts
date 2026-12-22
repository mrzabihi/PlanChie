import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { db, session, user } from "@planchie/db";
import { Errors } from "@planchie/shared";
import { generateToken, sha256 } from "./crypto";
import {
  devCreateSession,
  devDeleteUser,
  devFindSession,
  devGetUser,
  devListSessions,
  devRevokeAllSessions,
  devRevokeSession,
  devRevokeSessionById,
  devRotateSession,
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
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

/**
 * ST04 — refresh/rotate a session token.
 *
 * The caller presents the current token; if it is still valid (not revoked,
 * not expired, not idle, user active) a NEW token is issued and the stored
 * hash is replaced in place. The old token stops working immediately, so a
 * stolen copy cannot be replayed after the owner refreshes. A revoked session
 * is rejected here exactly as on the request path (`validateSession`).
 *
 * Returns null when the token is not a live session — the route maps that to
 * 401, never a fresh token.
 */
export async function refreshSession(token: string): Promise<CreatedSession | null> {
  const sessionHash = sha256(token);
  const newToken = generateToken();
  const newHash = sha256(newToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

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
    if (!devRotateSession(sessionHash, newHash, expiresAt.getTime())) return null;
    return { token: newToken, expiresAt };
  }

  const [row] = await db
    .select({
      sessionId: session.id,
      lastSeenAt: session.lastSeenAt,
      userStatus: user.status,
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
  if (Date.now() - row.lastSeenAt.getTime() > IDLE_TTL_MS) {
    await db.update(session).set({ revokedAt: new Date() }).where(eq(session.id, row.sessionId));
    return null;
  }

  // Conditional update: only rotate if the row is still live (a concurrent
  // revoke between the select and this update wins — zero rows → null).
  const rotated = await db
    .update(session)
    .set({ sessionHash: newHash, expiresAt, lastSeenAt: new Date() })
    .where(
      and(
        eq(session.id, row.sessionId),
        eq(session.sessionHash, sessionHash),
        isNull(session.revokedAt),
      ),
    )
    .returning({ id: session.id });
  if (rotated.length === 0) return null;

  return { token: newToken, expiresAt };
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

export interface UserSessionSummary {
  id: string;
  createdAt: number;
  lastSeenAt: number;
  expiresAt: number;
  revokedAt: number | null;
  /** True for the session making the request. */
  current: boolean;
}

/**
 * ST04: list the caller's own sessions, newest first. Never returns the token
 * or its hash — only metadata the owner needs to recognise a device.
 */
export async function listUserSessions(
  userId: string,
  currentSessionId: string,
): Promise<UserSessionSummary[]> {
  if (isDevAuthMode()) {
    return devListSessions(userId).map((s) => ({
      id: s.id,
      createdAt: s.createdAt,
      lastSeenAt: s.lastSeenAt,
      expiresAt: s.expiresAt,
      revokedAt: s.revokedAt,
      current: s.id === currentSessionId,
    }));
  }

  const rows = await db
    .select({
      id: session.id,
      createdAt: session.createdAt,
      lastSeenAt: session.lastSeenAt,
      expiresAt: session.expiresAt,
      revokedAt: session.revokedAt,
    })
    .from(session)
    .where(eq(session.userId, userId))
    .orderBy(desc(session.createdAt));

  return rows.map((r) => ({
    id: r.id,
    createdAt: r.createdAt.getTime(),
    lastSeenAt: r.lastSeenAt.getTime(),
    expiresAt: r.expiresAt.getTime(),
    revokedAt: r.revokedAt ? r.revokedAt.getTime() : null,
    current: r.id === currentSessionId,
  }));
}

/**
 * ST04: revoke one of the caller's own sessions by id. Owner-scoped: a foreign
 * or unknown id returns false (the route maps that to 404, never 403, so ids
 * cannot be probed). The current session cannot be revoked here — logout is
 * the explicit path for that.
 */
export async function revokeUserSessionById(
  userId: string,
  sessionId: string,
  currentSessionId: string,
): Promise<boolean> {
  if (sessionId === currentSessionId) return false;

  if (isDevAuthMode()) {
    return devRevokeSessionById(userId, sessionId);
  }

  // A non-uuid id would make Postgres throw 22P02 inside the route (500).
  // Treat it as an unknown session → false → 404, same as dev.
  if (!UUID_RE.test(sessionId)) return false;

  const updated = await db
    .update(session)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(session.id, sessionId),
        eq(session.userId, userId),
        isNull(session.revokedAt),
      ),
    )
    .returning({ id: session.id });
  return updated.length > 0;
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
