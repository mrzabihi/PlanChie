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
import { devCreatePlan, devResetPlanStore } from "../plan/dev-store";

const HOST = { userId: "host-1" };

/** Seed a plan owned by HOST so createInvite's host-ownership check passes. */
function seedPlan(hostId = HOST.userId): string {
  const plan = devCreatePlan({
    hostId,
    title: "پلن آزمایشی",
    description: null,
    world: "food",
    deliveryMode: "onsite",
    visibility: "public",
    priceModel: "free",
    joinPolicy: "open",
    hostModel: "individual",
    status: "draft",
    capacity: null,
  } as Parameters<typeof devCreatePlan>[0]);
  return plan.id;
}

let PLAN_1: string;
let PLAN_C: string;

beforeEach(() => {
  // Activate the dev store (the mode getter reads env at call time).
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
  devResetPlanStore();
  PLAN_1 = seedPlan();
  PLAN_C = seedPlan();
});

describe("invitation vertical slice (dev store)", () => {
  it("state 1 — public open invite: shell never leaks, unlock reveals", async () => {
    const { id } = await createInvite(
      {
        planId: PLAN_1,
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
      { planId: PLAN_1, title: "شام خصوصی", password: "رمز-امن-1234" },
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
    const a = await createInvite({ planId: PLAN_1, title: "پلن آ" }, HOST);
    const b = await createInvite({ planId: PLAN_1, title: "پلن ب" }, HOST);

    const unlockedA = await unlockInvite(a.id, undefined);
    await expect(getAuthorizedInvite(b.id, unlockedA.grantToken)).resolves.toBeNull();
    await expect(getAuthorizedInvite(b.id, null)).resolves.toBeNull();
  });

  it("expired invite cannot unlock", async () => {
    const { id } = await createInvite(
      { planId: PLAN_1, title: "منقضی", expiresAt: Date.now() - 1000 },
      HOST,
    );
    await expect(unlockInvite(id, undefined)).rejects.toMatchObject({
      code: "INVITATION_EXPIRED",
    });
  });

  it("maxUses=1 allows exactly one unlock, then reports exhaustion", async () => {
    const { id } = await createInvite(
      { planId: PLAN_1, title: "تک‌نفره", maxUses: 1 },
      HOST,
    );
    const first = await unlockInvite(id, undefined);
    expect(first.invite.title).toBe("تک‌نفره");

    await expect(unlockInvite(id, undefined)).rejects.toMatchObject({
      code: "INVITATION_EXHAUSTED",
    });
  });

  it("rejects invite creation by a non-host (BOLA prevention)", async () => {
    // A stranger who knows a confidential plan's id must NOT be able to mint an
    // invite for it — that would hand them a grant that renders the private plan.
    await expect(
      createInvite({ planId: PLAN_C, title: "نفوذ" }, { userId: "stranger-9" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("reports a foreign/unknown plan id as not-found (never confirms existence)", async () => {
    await expect(
      createInvite({ planId: "plan-does-not-exist", title: "x" }, HOST),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("cancel revokes prior grants and blocks further reveal", async () => {
    const { id } = await createInvite({ planId: PLAN_1, title: "قابل لغو" }, HOST);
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
    await createInvite({ planId: PLAN_C, title: "محرمانه" }, HOST);
    await expect(hasPlanAccessGrant(PLAN_C, [])).resolves.toBe(false);
  });

  it("true only for a live grant of an invite of THAT plan", async () => {
    const { id } = await createInvite({ planId: PLAN_C, title: "محرمانه" }, HOST);
    const { grantToken } = await unlockInvite(id, undefined);
    await expect(hasPlanAccessGrant(PLAN_C, [grantToken])).resolves.toBe(true);
    // A different plan is never authorized by this grant.
    await expect(hasPlanAccessGrant("plan-other", [grantToken])).resolves.toBe(false);
  });

  it("false for an unknown token", async () => {
    await createInvite({ planId: PLAN_C, title: "محرمانه" }, HOST);
    await expect(hasPlanAccessGrant(PLAN_C, ["not-a-real-token"])).resolves.toBe(false);
  });

  it("false after the invite is cancelled (grant revoked)", async () => {
    const { id } = await createInvite({ planId: PLAN_C, title: "محرمانه" }, HOST);
    const { grantToken } = await unlockInvite(id, undefined);
    await cancelInvite(id, HOST.userId);
    await expect(hasPlanAccessGrant(PLAN_C, [grantToken])).resolves.toBe(false);
  });

  it("true when any one of several tokens is valid", async () => {
    const { id } = await createInvite({ planId: PLAN_C, title: "محرمانه" }, HOST);
    const { grantToken } = await unlockInvite(id, undefined);
    await expect(hasPlanAccessGrant(PLAN_C, ["bogus", grantToken])).resolves.toBe(true);
  });
});
