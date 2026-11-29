import { and, eq, gt, isNull } from "drizzle-orm";
import { db, session, user } from "@planchie/db";
import { Errors } from "@planchie/shared";
import { generateToken, sha256 } from "./crypto";

/**
 * Session management. ADR-0003.
 * - Token is random; only its SHA-256 hash is stored.
 * - Absolute + idle timeout; rotation on sensitive change.
 * - Revocation on logout / account deletion.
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
}

/** Validate a raw token; returns the user or null. Updates lastSeenAt (idle). */
export async function validateSession(token: string): Promise<SessionUser | null> {
  const sessionHash = sha256(token);
  const [row] = await db
    .select({
      sessionId: session.id,
      userId: session.userId,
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

  // idle timeout
  if (Date.now() - row.lastSeenAt.getTime() > IDLE_TTL_MS) {
    await db.update(session).set({ revokedAt: new Date() }).where(eq(session.id, row.sessionId));
    return null;
  }

  await db.update(session).set({ lastSeenAt: new Date() }).where(eq(session.id, row.sessionId));
  return { userId: row.userId, sessionId: row.sessionId };
}

export async function revokeSession(token: string): Promise<void> {
  const sessionHash = sha256(token);
  await db.update(session).set({ revokedAt: new Date() }).where(eq(session.sessionHash, sessionHash));
}

export async function revokeAllSessions(userId: string): Promise<void> {
  await db
    .update(session)
    .set({ revokedAt: new Date() })
    .where(and(eq(session.userId, userId), isNull(session.revokedAt)));
}

/** D8: account deletion = immediate soft-delete + session revoke. */
export async function deleteAccount(userId: string): Promise<void> {
  await db
    .update(user)
    .set({ status: "deleted", deletedAt: new Date() })
    .where(eq(user.id, userId));
  await revokeAllSessions(userId);
}

export function assertAuthenticated(userId: string | null): asserts userId is string {
  if (!userId) throw Errors.unauthenticated();
}
