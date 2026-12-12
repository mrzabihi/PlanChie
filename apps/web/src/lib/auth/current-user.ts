import { validateSession } from "@planchie/core";
import { readSessionToken } from "./cookies";

/**
 * Resolve the current user from the session cookie (server-side only).
 * Returns null for guests — guest browsing must keep working.
 */

export interface CurrentUser {
  userId: string;
  sessionId: string;
  role: string;
  /** SE01: curator category scoping; NULL = reviews everything. */
  reviewWorlds: string[] | null;
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const token = await readSessionToken();
  if (!token) return null;
  const session = await validateSession(token);
  if (!session) return null;
  return {
    userId: session.userId,
    sessionId: session.sessionId,
    role: session.role,
    reviewWorlds: session.reviewWorlds,
  };
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    // Caller should redirect; throwing here keeps use-cases honest.
    throw new Error("UNAUTHENTICATED");
  }
  return user;
}
