/**
 * Invitation vertical-slice use-case tests (JTBD J2 §9–§11).
 *
 * Exercised through the dev store (AUTH_DEV_MODE=1, non-production) — the same
 * code path the web app uses when run without Postgres. Covers the four unlock
 * states, shell non-leakage, grant scoping + re-check, expiry, exhaustion, and
 * cancel-revokes-grants.
 */
import { beforeEach, describe, expect, it } from "vitest";
import {
  cancelInvite,
  createInvite,
  getAuthorizedInvite,
  getInviteShell,
  hasPlanAccessGrant,
  unlockInvite,
} from "./invite.usecase";

const HOST = { userId: "host-1" };

beforeEach(() => {
  // Activate the dev store (the mode getter reads env at call time).
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
});

describe("invitation vertical slice (dev store)", () => {
  it("state 1 — public open invite: shell never leaks, unlock reveals", async () => {
    const { id } = await createInvite(
      {
        planId: "plan-1",
        title: "پیک‌نیک شب یلدا",
        startAt: Date.now() + 86_400_000,
        locationSummary: "باغ کتاب تهران",
      },
      HOST,
    );

    const shell = await getInviteShell(id);
    expect(shell).not.toBeNull();
    expect(shell?.locked).toBe(false);
    const raw = JSON.stringify(shell);
    expect(raw).not.toContain("پیک‌نیک شب یلدا");
    expect(raw).not.toContain("باغ کتاب");

    const unlocked = await unlockInvite(id, undefined);
    expect(unlocked.invite.title).toBe("پیک‌نیک شب یلدا");
    expect(unlocked.invite.locationSummary).toBe("باغ کتاب تهران");

    const rechecked = await getAuthorizedInvite(id, unlocked.grantToken);
    expect(rechecked?.title).toBe("پیک‌نیک شب یلدا");
  });

  it("state 2 — locked invite: wrong password rejected, right one reveals", async () => {
    const { id } = await createInvite(
      { planId: "plan-1", title: "شام خصوصی", password: "رمز-امن-1234" },
      HOST,
    );

    const shell = await getInviteShell(id);
    expect(shell?.locked).toBe(true);
    expect(JSON.stringify(shell)).not.toContain("شام خصوصی");

    await expect(unlockInvite(id, "رمز-غلط")).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(unlockInvite(id, undefined)).rejects.toMatchObject({
      code: "INVITATION_INVALID",
    });

    const ok = await unlockInvite(id, "رمز-امن-1234");
    expect(ok.invite.title).toBe("شام خصوصی");
    expect(ok.invite.locked).toBe(true);
  });

  it("grant is scoped to its invite — A's token never opens B", async () => {
    const a = await createInvite({ planId: "plan-1", title: "پلن آ" }, HOST);
    const b = await createInvite({ planId: "plan-1", title: "پلن ب" }, HOST);

    const unlockedA = await unlockInvite(a.id, undefined);
    await expect(getAuthorizedInvite(b.id, unlockedA.grantToken)).resolves.toBeNull();
    await expect(getAuthorizedInvite(b.id, null)).resolves.toBeNull();
  });

  it("expired invite cannot unlock", async () => {
    const { id } = await createInvite(
      { planId: "plan-1", title: "منقضی", expiresAt: Date.now() - 1000 },
      HOST,
    );
    await expect(unlockInvite(id, undefined)).rejects.toMatchObject({
      code: "INVITATION_EXPIRED",
    });
  });

  it("maxUses=1 allows exactly one unlock, then reports exhaustion", async () => {
    const { id } = await createInvite(
      { planId: "plan-1", title: "تک‌نفره", maxUses: 1 },
      HOST,
    );
    const first = await unlockInvite(id, undefined);
    expect(first.invite.title).toBe("تک‌نفره");

    await expect(unlockInvite(id, undefined)).rejects.toMatchObject({
      code: "INVITATION_EXHAUSTED",
    });
  });

  it("cancel revokes prior grants and blocks further reveal", async () => {
    const { id } = await createInvite({ planId: "plan-1", title: "قابل لغو" }, HOST);
    const unlocked = await unlockInvite(id, undefined);
    expect((await getAuthorizedInvite(id, unlocked.grantToken))?.title).toBe("قابل لغو");

    await cancelInvite(id, HOST.userId);

    await expect(getAuthorizedInvite(id, unlocked.grantToken)).resolves.toBeNull();
    const shell = await getInviteShell(id);
    expect(shell?.cancelled).toBe(true);
  });
});

describe("hasPlanAccessGrant — confidential plan gate (gap G1)", () => {
  it("false with no tokens", async () => {
    await createInvite({ planId: "plan-c", title: "محرمانه" }, HOST);
    await expect(hasPlanAccessGrant("plan-c", [])).resolves.toBe(false);
  });

  it("true only for a live grant of an invite of THAT plan", async () => {
    const { id } = await createInvite({ planId: "plan-c", title: "محرمانه" }, HOST);
    const { grantToken } = await unlockInvite(id, undefined);
    await expect(hasPlanAccessGrant("plan-c", [grantToken])).resolves.toBe(true);
    // A different plan is never authorized by this grant.
    await expect(hasPlanAccessGrant("plan-other", [grantToken])).resolves.toBe(false);
  });

  it("false for an unknown token", async () => {
    await createInvite({ planId: "plan-c", title: "محرمانه" }, HOST);
    await expect(hasPlanAccessGrant("plan-c", ["not-a-real-token"])).resolves.toBe(false);
  });

  it("false after the invite is cancelled (grant revoked)", async () => {
    const { id } = await createInvite({ planId: "plan-c", title: "محرمانه" }, HOST);
    const { grantToken } = await unlockInvite(id, undefined);
    await cancelInvite(id, HOST.userId);
    await expect(hasPlanAccessGrant("plan-c", [grantToken])).resolves.toBe(false);
  });

  it("true when any one of several tokens is valid", async () => {
    const { id } = await createInvite({ planId: "plan-c", title: "محرمانه" }, HOST);
    const { grantToken } = await unlockInvite(id, undefined);
    await expect(hasPlanAccessGrant("plan-c", ["bogus", grantToken])).resolves.toBe(true);
  });
});
