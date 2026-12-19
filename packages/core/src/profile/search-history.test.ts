import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { devCreateUser, devResetUserStore } from "../auth/dev-store";
import { devResetProfileStore } from "./dev-store";
import {
  INTEREST_WORLDS,
  clearMySearchHistory,
  getMyPersonalization,
  getPersonalizationForUser,
  listMySearchHistory,
  recordSearch,
  updateMyPersonalization,
} from "./search-history.usecase";

beforeEach(() => {
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
  devResetUserStore();
  devResetProfileStore();
});

afterEach(() => {
  delete process.env.AUTH_DEV_MODE;
});

describe("ST07 — personalization consent", () => {
  it("defaults to consent off with no interests", async () => {
    const u = devCreateUser({ identifierHash: "sh1", isEmail: false });
    expect(await getMyPersonalization(u.id)).toEqual({ consent: false, interests: [] });
  });

  it("turns consent on and stores chosen worlds", async () => {
    const u = devCreateUser({ identifierHash: "sh2", isEmail: false });
    const next = await updateMyPersonalization(u.id, {
      consent: true,
      interests: ["طبیعت", "آرامش"],
    });
    expect(next.consent).toBe(true);
    expect(next.interests).toEqual(["طبیعت", "آرامش"]);
  });

  it("drops unknown world ids and de-duplicates", async () => {
    const u = devCreateUser({ identifierHash: "sh3", isEmail: false });
    const next = await updateMyPersonalization(u.id, {
      consent: true,
      interests: ["طبیعت", "طبیعت", "not-a-world"],
    });
    expect(next.interests).toEqual(["طبیعت"]);
  });

  it("reports no interests while consent is off, even if worlds were stored", async () => {
    const u = devCreateUser({ identifierHash: "sh4", isEmail: false });
    await updateMyPersonalization(u.id, { consent: true, interests: ["فرهنگ"] });
    const off = await updateMyPersonalization(u.id, { consent: false });
    expect(off).toEqual({ consent: false, interests: [] });
  });

  it("getPersonalizationForUser fails closed for a guest or missing user", async () => {
    expect(await getPersonalizationForUser(null)).toEqual({ consent: false, interests: [] });
    expect(await getPersonalizationForUser(undefined)).toEqual({ consent: false, interests: [] });
    expect(await getPersonalizationForUser("no-such-user")).toEqual({
      consent: false,
      interests: [],
    });
  });

  it("requires a user id", async () => {
    await expect(getMyPersonalization("")).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(updateMyPersonalization("", { consent: true })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("edits and deletes interests (PR06: ویرایش و حذف ممکن باشد)", async () => {
    const u = devCreateUser({ identifierHash: "sh-edit", isEmail: false });
    await updateMyPersonalization(u.id, { consent: true, interests: ["طبیعت", "فرهنگ"] });
    // Edit: replace the selection.
    const edited = await updateMyPersonalization(u.id, { interests: ["آرامش"] });
    expect(edited.interests).toEqual(["آرامش"]);
    // Delete: clearing the list persists an empty selection.
    const cleared = await updateMyPersonalization(u.id, { interests: [] });
    expect(cleared.interests).toEqual([]);
    expect((await getMyPersonalization(u.id)).interests).toEqual([]);
  });

  it("exposes the seven canonical world ids", () => {
    expect(INTEREST_WORLDS).toHaveLength(7);
    expect(INTEREST_WORLDS).toContain("طبیعت");
  });
});

describe("ST07 — search history", () => {
  it("does not record a search while consent is off", async () => {
    const u = devCreateUser({ identifierHash: "sh5", isEmail: false });
    expect(await recordSearch(u.id, { query: "کافه" })).toEqual({ recorded: false });
    expect(await listMySearchHistory(u.id)).toEqual([]);
  });

  it("records searches once consent is on, newest first", async () => {
    const u = devCreateUser({ identifierHash: "sh6", isEmail: false });
    await updateMyPersonalization(u.id, { consent: true });
    expect(await recordSearch(u.id, { query: "کافه" })).toEqual({ recorded: true });
    expect(await recordSearch(u.id, { query: "کوه" })).toEqual({ recorded: true });
    const history = await listMySearchHistory(u.id);
    expect(history.map((h) => h.query)).toEqual(["کوه", "کافه"]);
  });

  it("collapses a consecutive duplicate search", async () => {
    const u = devCreateUser({ identifierHash: "sh7", isEmail: false });
    await updateMyPersonalization(u.id, { consent: true });
    await recordSearch(u.id, { query: "کافه" });
    expect(await recordSearch(u.id, { query: "کافه" })).toEqual({ recorded: false });
    expect(await listMySearchHistory(u.id)).toHaveLength(1);
  });

  it("clears history with a hard delete so it cannot come back", async () => {
    const u = devCreateUser({ identifierHash: "sh8", isEmail: false });
    await updateMyPersonalization(u.id, { consent: true });
    await recordSearch(u.id, { query: "کافه" });
    await recordSearch(u.id, { query: "کوه" });
    expect(await clearMySearchHistory(u.id)).toEqual({ cleared: true });
    expect(await listMySearchHistory(u.id)).toEqual([]);
  });

  it("keeps each account's history isolated", async () => {
    const a = devCreateUser({ identifierHash: "sh9a", isEmail: false });
    const b = devCreateUser({ identifierHash: "sh9b", isEmail: false });
    await updateMyPersonalization(a.id, { consent: true });
    await updateMyPersonalization(b.id, { consent: true });
    await recordSearch(a.id, { query: "کافه" });
    expect(await listMySearchHistory(b.id)).toEqual([]);
    await clearMySearchHistory(a.id);
    expect(await listMySearchHistory(a.id)).toEqual([]);
  });

  it("rejects an empty query", async () => {
    const u = devCreateUser({ identifierHash: "sh10", isEmail: false });
    await updateMyPersonalization(u.id, { consent: true });
    await expect(recordSearch(u.id, { query: "   " })).rejects.toThrow();
  });

  it("requires a user id", async () => {
    await expect(listMySearchHistory("")).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(clearMySearchHistory("")).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(recordSearch("", { query: "کافه" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
