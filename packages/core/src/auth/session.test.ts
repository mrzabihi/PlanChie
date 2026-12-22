import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { devCreateUser, devResetUserStore } from "./dev-store";
import {
  createSession,
  listUserSessions,
  refreshSession,
  revokeUserSessionById,
  validateSession,
} from "./session.usecase";

/**
 * ST04 — session listing and revocation.
 *
 * Two valid sessions for one user: the owner can see both, the current one is
 * marked, revoking the other makes its token invalid immediately, and the
 * first session keeps working. Foreign ids are never revocable.
 */
describe("session management (ST04)", () => {
  const saved = {
    nodeEnv: process.env.NODE_ENV,
    authDevMode: process.env.AUTH_DEV_MODE,
  };

  beforeEach(() => {
    process.env.AUTH_DEV_MODE = "1";
    devResetUserStore();
  });

  afterEach(() => {
    process.env.NODE_ENV = saved.nodeEnv;
    if (saved.authDevMode === undefined) delete process.env.AUTH_DEV_MODE;
    else process.env.AUTH_DEV_MODE = saved.authDevMode;
  });

  async function twoSessions() {
    const user = devCreateUser({
      identifierHash: `hash-${Math.random()}`,
      isEmail: false,
    });
    const first = await createSession(user.id);
    const second = await createSession(user.id);
    const firstUser = await validateSession(first.token);
    const secondUser = await validateSession(second.token);
    if (!firstUser || !secondUser) throw new Error("expected sessions");
    return { user, first, second, firstUser, secondUser };
  }

  it("lists both sessions and marks the current one", async () => {
    const { user, firstUser } = await twoSessions();
    const rows = await listUserSessions(user.id, firstUser.sessionId);
    expect(rows).toHaveLength(2);
    expect(rows.filter((r) => r.current)).toHaveLength(1);
    expect(rows.find((r) => r.current)?.id).toBe(firstUser.sessionId);
    // Never leaks the token or its hash.
    for (const r of rows) {
      expect(Object.keys(r)).not.toContain("token");
      expect(Object.keys(r)).not.toContain("sessionHash");
    }
  });

  it("revoking the second session invalidates it and keeps the first alive", async () => {
    const { user, first, second, firstUser, secondUser } = await twoSessions();
    const ok = await revokeUserSessionById(user.id, secondUser.sessionId, firstUser.sessionId);
    expect(ok).toBe(true);

    expect(await validateSession(second.token)).toBeNull();
    expect(await validateSession(first.token)).not.toBeNull();
  });

  it("refuses to revoke the current session through this path", async () => {
    const { user, firstUser } = await twoSessions();
    const ok = await revokeUserSessionById(user.id, firstUser.sessionId, firstUser.sessionId);
    expect(ok).toBe(false);
  });

  it("cannot revoke another user's session (owner-scoped)", async () => {
    const { firstUser, secondUser } = await twoSessions();
    const other = devCreateUser({
      identifierHash: `hash-${Math.random()}`,
      isEmail: false,
    });
    const ok = await revokeUserSessionById(other.id, secondUser.sessionId, firstUser.sessionId);
    expect(ok).toBe(false);
    // The target session is untouched.
    const rows = await listUserSessions(other.id, firstUser.sessionId);
    expect(rows).toHaveLength(0);
  });

  it("returns false for an unknown session id", async () => {
    const { user, firstUser } = await twoSessions();
    expect(
      await revokeUserSessionById(user.id, "00000000-0000-0000-0000-000000000000", firstUser.sessionId),
    ).toBe(false);
  });

  it("refresh rotates the token: old token dies, new token works, same session row", async () => {
    const { user, first, firstUser } = await twoSessions();
    const refreshed = await refreshSession(first.token);
    expect(refreshed).not.toBeNull();
    expect(refreshed!.token).not.toBe(first.token);

    // Old token is rejected immediately; the new token validates.
    expect(await validateSession(first.token)).toBeNull();
    const after = await validateSession(refreshed!.token);
    expect(after).not.toBeNull();
    expect(after!.sessionId).toBe(firstUser.sessionId);

    // Rotation is in place — still exactly two sessions, not three.
    const rows = await listUserSessions(user.id, after!.sessionId);
    expect(rows).toHaveLength(2);
  });

  it("refresh rejects a revoked session (policy applies to refresh too)", async () => {
    const { user, first, second, firstUser, secondUser } = await twoSessions();
    await revokeUserSessionById(user.id, secondUser.sessionId, firstUser.sessionId);
    expect(await refreshSession(second.token)).toBeNull();
    // The first session is unaffected and can still refresh.
    expect(await refreshSession(first.token)).not.toBeNull();
  });

  it("refresh rejects an unknown token", async () => {
    expect(await refreshSession("not-a-real-token")).toBeNull();
  });
});
