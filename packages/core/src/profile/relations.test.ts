import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { devCreateUser, devResetUserStore, devSetUserHandle } from "../auth/dev-store";
import { devResetProfileStore, devUpsertProfile } from "./dev-store";
import { blockUser, unblockUser } from "./blocking.usecase";
import {
  getMyRelationsOverview,
  isPlanSaved,
  listConnectionSuggestions,
  listMyFriends,
  listMyFriendRequests,
  listMySavedItems,
  removeFriend,
  respondToFriendRequest,
  savePlan,
  sendFriendRequest,
  unsavePlan,
} from "./relations.usecase";
import { createDraftPlan } from "../plan/create-draft.usecase";
import { devResetPlanStore, devUpdatePlan } from "../plan/dev-store";
import { devResetChannels } from "../channel/dev-store";
import { createGroup } from "../channel/usecase";

beforeEach(() => {
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
  devResetUserStore();
  devResetProfileStore();
  devResetPlanStore();
  devResetChannels();
});

afterEach(() => {
  delete process.env.AUTH_DEV_MODE;
});

function makePerson(name: string, handle: string) {
  const u = devCreateUser({ identifierHash: `rel_${handle}`, isEmail: false, displayName: name });
  devSetUserHandle(u.id, handle);
  devUpsertProfile(u.id, { firstNameFa: name });
  return u;
}

describe("PR11: دوستی و درخواست", () => {
  it("درخواست دوستی با رضایت دوطرفه پذیرفته می‌شود", async () => {
    const a = makePerson("الف", "alpha");
    const b = makePerson("ب", "beta");

    expect(await sendFriendRequest(a.id, { userId: b.id })).toEqual({ status: "pending" });
    expect(await listMyFriends(a.id)).toEqual([]);
    expect(await listMyFriends(b.id)).toEqual([]);

    const reqs = await listMyFriendRequests(b.id);
    expect(reqs.incoming.map((r) => r.userId)).toEqual([a.id]);
    expect(reqs.outgoing).toEqual([]);

    expect(await respondToFriendRequest(b.id, { userId: a.id, action: "accept" })).toEqual({
      status: "accepted",
    });
    expect((await listMyFriends(a.id)).map((f) => f.userId)).toEqual([b.id]);
    expect((await listMyFriends(b.id)).map((f) => f.userId)).toEqual([a.id]);
  });

  it("درخواست معکوس به‌عنوان رضایت دوطرفه پذیرفته می‌شود", async () => {
    const a = makePerson("الف", "alpha2");
    const b = makePerson("ب", "beta2");
    await sendFriendRequest(a.id, { userId: b.id });
    expect(await sendFriendRequest(b.id, { userId: a.id })).toEqual({ status: "accepted" });
    expect((await listMyFriends(a.id)).map((f) => f.userId)).toEqual([b.id]);
  });

  it("فقط گیرندهٔ درخواست می‌تواند پاسخ دهد", async () => {
    const a = makePerson("الف", "alpha3");
    const b = makePerson("ب", "beta3");
    const c = makePerson("ج", "gamma3");
    await sendFriendRequest(a.id, { userId: b.id });

    await expect(
      respondToFriendRequest(a.id, { userId: b.id, action: "accept" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      respondToFriendRequest(c.id, { userId: a.id, action: "accept" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await listMyFriends(a.id)).toEqual([]);
  });

  it("رد درخواست دوستی ایجاد نمی‌کند و درخواست تازه ممکن است", async () => {
    const a = makePerson("الف", "alpha4");
    const b = makePerson("ب", "beta4");
    await sendFriendRequest(a.id, { userId: b.id });
    expect(await respondToFriendRequest(b.id, { userId: a.id, action: "decline" })).toEqual({
      status: "declined",
    });
    expect(await listMyFriends(a.id)).toEqual([]);
    expect(await listMyFriendRequests(a.id)).toEqual({ incoming: [], outgoing: [] });

    expect(await sendFriendRequest(a.id, { userId: b.id })).toEqual({ status: "pending" });
  });

  it("درخواست به خود و کاربر ناموجود رد می‌شود", async () => {
    const a = makePerson("الف", "alpha5");
    await expect(sendFriendRequest(a.id, { userId: a.id })).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    });
    await expect(
      sendFriendRequest(a.id, { userId: "00000000-0000-4000-8000-00000000dead" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("درخواست تکراری در همان جهت idempotent است", async () => {
    const a = makePerson("الف", "alpha6");
    const b = makePerson("ب", "beta6");
    expect(await sendFriendRequest(a.id, { userId: b.id })).toEqual({ status: "pending" });
    expect(await sendFriendRequest(a.id, { userId: b.id })).toEqual({ status: "pending" });
    const reqs = await listMyFriendRequests(b.id);
    expect(reqs.incoming).toHaveLength(1);
  });

  it("حذف دوست رابطه را قطع می‌کند و idempotent است", async () => {
    const a = makePerson("الف", "alpha7");
    const b = makePerson("ب", "beta7");
    await sendFriendRequest(a.id, { userId: b.id });
    await respondToFriendRequest(b.id, { userId: a.id, action: "accept" });
    expect(await removeFriend(a.id, { userId: b.id })).toEqual({ removed: true });
    expect(await removeFriend(a.id, { userId: b.id })).toEqual({ removed: true });
    expect(await listMyFriends(a.id)).toEqual([]);
    expect(await listMyFriends(b.id)).toEqual([]);
  });

  it("مسدودسازی دوستی و درخواست را قطع می‌کند و پیشنهاد را حذف می‌کند", async () => {
    const a = makePerson("الف", "alpha8");
    const b = makePerson("ب", "beta8");
    const c = makePerson("ج", "gamma8");
    await sendFriendRequest(a.id, { userId: b.id });
    await respondToFriendRequest(b.id, { userId: a.id, action: "accept" });
    await sendFriendRequest(a.id, { userId: c.id });

    await blockUser(a.id, { userId: b.id });
    expect(await listMyFriends(a.id)).toEqual([]);
    expect(await listMyFriends(b.id)).toEqual([]);
    // The pending request to c is untouched; the blocked pair is gone.
    expect((await listMyFriendRequests(a.id)).outgoing.map((r) => r.userId)).toEqual([c.id]);

    // A blocked pair cannot send a new request.
    await expect(sendFriendRequest(a.id, { userId: b.id })).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    });
    await expect(sendFriendRequest(b.id, { userId: a.id })).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    });

    // Suggestions exclude blocked users and existing connections.
    const suggestions = await listConnectionSuggestions(a.id, 10);
    expect(suggestions.some((s) => s.userId === b.id)).toBe(false);
    expect(suggestions.some((s) => s.userId === c.id)).toBe(false);
    expect(suggestions.some((s) => s.userId === a.id)).toBe(false);

    // Un-blocking does not restore the friendship.
    await unblockUser(a.id, { userId: b.id });
    expect(await listMyFriends(a.id)).toEqual([]);
  });

  it("فهرست‌ها owner-scoped هستند", async () => {
    const a = makePerson("الف", "alpha9");
    const b = makePerson("ب", "beta9");
    const c = makePerson("ج", "gamma9");
    await sendFriendRequest(a.id, { userId: b.id });
    await respondToFriendRequest(b.id, { userId: a.id, action: "accept" });
    expect((await listMyFriends(c.id)).map((f) => f.userId)).toEqual([]);
    expect(await listMyFriendRequests(c.id)).toEqual({ incoming: [], outgoing: [] });
  });

  it("شناسهٔ کاربر لازم است", async () => {
    await expect(listMyFriends("")).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(listMyFriendRequests("")).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(sendFriendRequest("", { userId: "x" })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});

describe("PR11: پلن‌های ذخیره‌شده", () => {
  it("ذخیره و حذف پلن owner-scoped و idempotent است", async () => {
    const a = makePerson("الف", "saved_a");
    const b = makePerson("ب", "saved_b");
    const { id: planId } = await createDraftPlan({ title: "پلن ذخیره" }, { userId: a.id });
    devUpdatePlan(planId, { visibility: "public", status: "published" });

    expect(await savePlan(b.id, { planId })).toEqual({ saved: true });
    expect(await savePlan(b.id, { planId })).toEqual({ saved: true });
    expect(await isPlanSaved(b.id, planId)).toBe(true);
    expect(await isPlanSaved(a.id, planId)).toBe(false);

    const list = await listMySavedItems(b.id);
    expect(list).toHaveLength(1);
    expect(list[0]?.planId).toBe(planId);
    expect(list[0]?.title).toBe("پلن ذخیره");
    expect(await listMySavedItems(a.id)).toEqual([]);

    expect(await unsavePlan(b.id, { planId })).toEqual({ unsaved: true });
    expect(await unsavePlan(b.id, { planId })).toEqual({ unsaved: true });
    expect(await listMySavedItems(b.id)).toEqual([]);
  });

  it("پلن خصوصی دیگری قابل ذخیره نیست و در فهرست نمی‌ماند", async () => {
    const a = makePerson("الف", "saved_c");
    const b = makePerson("ب", "saved_d");
    const { id: planId } = await createDraftPlan({ title: "پلن خصوصی" }, { userId: a.id });
    devUpdatePlan(planId, { visibility: "private" });

    await expect(savePlan(b.id, { planId })).rejects.toMatchObject({ code: "NOT_FOUND" });

    // A plan that becomes private after being saved disappears from the list.
    devUpdatePlan(planId, { visibility: "public" });
    await savePlan(b.id, { planId });
    devUpdatePlan(planId, { visibility: "private" });
    expect(await listMySavedItems(b.id)).toEqual([]);
  });

  it("پلن ناموجود قابل ذخیره نیست", async () => {
    const a = makePerson("الف", "saved_e");
    await expect(
      savePlan(a.id, { planId: "00000000-0000-4000-8000-00000000dead" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("PR11: نمای کلی روابط", () => {
  it("نقش‌ها تفکیک می‌شوند و گروه تحت مدیریت و پلن ذخیره‌شده را برمی‌گرداند", async () => {
    const a = makePerson("الف", "ov_a");
    const b = makePerson("ب", "ov_b");
    const c = makePerson("ج", "ov_c");

    await sendFriendRequest(a.id, { userId: b.id });
    await respondToFriendRequest(b.id, { userId: a.id, action: "accept" });
    await sendFriendRequest(c.id, { userId: a.id });

    await createGroup(
      { handle: "my-group", name: "گروه من", visibility: "public", joinPolicy: "open" },
      { userId: a.id },
    );

    const { id: planId } = await createDraftPlan({ title: "پلن عمومی" }, { userId: b.id });
    devUpdatePlan(planId, { visibility: "public", status: "published" });
    await savePlan(a.id, { planId });

    const overview = await getMyRelationsOverview(a.id);
    expect(overview.friends.map((f) => f.userId)).toEqual([b.id]);
    expect(overview.incomingRequests.map((r) => r.userId)).toEqual([c.id]);
    expect(overview.outgoingRequests).toEqual([]);
    expect(overview.ownedGroups.map((g) => g.handle)).toEqual(["my-group"]);
    expect(overview.savedItems.map((s) => s.planId)).toEqual([planId]);
    expect(overview.suggestions.some((s) => s.userId === b.id)).toBe(false);
    expect(overview.suggestions.some((s) => s.userId === c.id)).toBe(false);
  });
});
