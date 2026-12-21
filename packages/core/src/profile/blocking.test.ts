import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { devCreateUser, devResetUserStore, devSetUserHandle } from "../auth/dev-store";
import { devResetProfileStore, devUpsertProfile } from "./dev-store";
import {
  blockUser,
  getBlockedIdsForUser,
  getLocationConsentForUser,
  getMyLocationConsent,
  isBlockedBy,
  listMyBlockedUsers,
  unblockUser,
  updateMyLocationConsent,
} from "./blocking.usecase";
import { searchPeople } from "../plan/collaborator.usecase";
import {
  addCollaborator,
  listCollaborators,
  removeCollaborator,
} from "../plan/collaborator.usecase";
import { devResetCollaboratorStore } from "../plan/collaborator.dev-store";
import { createDraftPlan } from "../plan/create-draft.usecase";
import { devResetPlanStore } from "../plan/dev-store";

beforeEach(() => {
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
  devResetUserStore();
  devResetProfileStore();
  devResetPlanStore();
  devResetCollaboratorStore();
});

afterEach(() => {
  delete process.env.AUTH_DEV_MODE;
});

function makePerson(name: string, handle: string) {
  const u = devCreateUser({ identifierHash: `blk_${handle}`, isEmail: false, displayName: name });
  devSetUserHandle(u.id, handle);
  devUpsertProfile(u.id, { firstNameFa: name });
  return u;
}

describe("ST09 — block list", () => {
  it("rejects blocking yourself", async () => {
    const me = makePerson("من", "me");
    await expect(blockUser(me.id, { userId: me.id })).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    });
  });

  it("rejects blocking a user that does not exist", async () => {
    const me = makePerson("من", "me2");
    await expect(
      blockUser(me.id, { userId: "00000000-0000-4000-8000-00000000dead" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("blocks a user and is idempotent", async () => {
    const me = makePerson("من", "me3");
    const target = makePerson("رضا", "reza");
    expect(await blockUser(me.id, { userId: target.id })).toEqual({ blocked: true });
    expect(await blockUser(me.id, { userId: target.id })).toEqual({ blocked: true });
    const list = await listMyBlockedUsers(me.id);
    expect(list).toHaveLength(1);
    expect(list[0]?.userId).toBe(target.id);
    expect(list[0]?.displayName).toBe("رضا");
    expect(list[0]?.handle).toBe("reza");
  });

  it("is per-blocker: blocking by A does not hide the user from B", async () => {
    const a = makePerson("الف", "alpha");
    const b = makePerson("ب", "beta");
    const target = makePerson("رضا", "reza2");
    await blockUser(a.id, { userId: target.id });
    expect(await isBlockedBy(a.id, target.id)).toBe(true);
    expect(await isBlockedBy(b.id, target.id)).toBe(false);
    expect(await getBlockedIdsForUser(a.id)).toEqual([target.id]);
    expect(await getBlockedIdsForUser(b.id)).toEqual([]);
  });

  it("hides a blocked user from the blocker's people search only", async () => {
    const me = makePerson("من", "me4");
    const target = makePerson("رضا", "reza3");
    const other = makePerson("دیگری", "other");
    await blockUser(me.id, { userId: target.id });

    const mine = await searchPeople("رضا", { viewerId: me.id });
    expect(mine.some((r) => r.userId === target.id)).toBe(false);

    const theirs = await searchPeople("رضا", { viewerId: other.id });
    expect(theirs.some((r) => r.userId === target.id)).toBe(true);
  });

  it("un-blocks with a hard delete and is idempotent", async () => {
    const me = makePerson("من", "me5");
    const target = makePerson("رضا", "reza4");
    await blockUser(me.id, { userId: target.id });
    expect(await unblockUser(me.id, { userId: target.id })).toEqual({ unblocked: true });
    expect(await unblockUser(me.id, { userId: target.id })).toEqual({ unblocked: true });
    expect(await listMyBlockedUsers(me.id)).toEqual([]);
    expect(await isBlockedBy(me.id, target.id)).toBe(false);
    // The user is searchable again after un-blocking.
    const results = await searchPeople("رضا", { viewerId: me.id });
    expect(results.some((r) => r.userId === target.id)).toBe(true);
  });

  it("un-blocking never restores a collaborator relationship without fresh consent", async () => {
    const host = makePerson("میزبان", "host");
    const target = makePerson("سارا", "sara");
    const { id: planId } = await createDraftPlan({ title: "پلن تست مسدود" }, { userId: host.id });
    await addCollaborator(planId, target.id, "co_host", host.id);
    await blockUser(host.id, { userId: target.id });
    await removeCollaborator(planId, target.id, host.id);
    await unblockUser(host.id, { userId: target.id });
    expect(await listCollaborators(planId, { userId: host.id })).toHaveLength(0);
  });

  it("getBlockedIdsForUser returns [] for a missing viewer", async () => {
    expect(await getBlockedIdsForUser(null)).toEqual([]);
    expect(await getBlockedIdsForUser(undefined)).toEqual([]);
    expect(await getBlockedIdsForUser("")).toEqual([]);
  });

  it("requires a user id", async () => {
    await expect(blockUser("", { userId: "x" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(unblockUser("", { userId: "x" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(listMyBlockedUsers("")).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("ST09 — precise-location consent", () => {
  it("defaults to off", async () => {
    const me = makePerson("من", "me6");
    expect(await getMyLocationConsent(me.id)).toEqual({ preciseLocationConsent: false });
  });

  it("turns on only on explicit opt-in and can be turned off again", async () => {
    const me = makePerson("من", "me7");
    expect(await updateMyLocationConsent(me.id, { consent: true })).toEqual({
      preciseLocationConsent: true,
    });
    expect(await getMyLocationConsent(me.id)).toEqual({ preciseLocationConsent: true });
    expect(await updateMyLocationConsent(me.id, { consent: false })).toEqual({
      preciseLocationConsent: false,
    });
  });

  it("getLocationConsentForUser fails closed for a guest or missing user", async () => {
    expect(await getLocationConsentForUser(null)).toBe(false);
    expect(await getLocationConsentForUser(undefined)).toBe(false);
    expect(await getLocationConsentForUser("no-such-user")).toBe(false);
  });

  it("requires a user id", async () => {
    await expect(getMyLocationConsent("")).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(updateMyLocationConsent("", { consent: true })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});
