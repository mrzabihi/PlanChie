import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createGroup, listMyGroups } from "./usecase";
import { devResetChannels } from "./dev-store";

/**
 * Group creation (Channel = group) — the known P1/P2 gap. Covers handle
 * canonicalization, uniqueness, validation, and owner-scoped listing.
 */

const OWNER = "00000000-0000-4000-8000-0000000000a1";
const OTHER = "00000000-0000-4000-8000-0000000000b2";

beforeEach(() => {
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
  devResetChannels();
});
afterEach(() => {
  delete process.env.AUTH_DEV_MODE;
});

describe("createGroup", () => {
  it("creates a group with a canonical handle", async () => {
    const { id, handle } = await createGroup(
      { handle: "  @رفقای پنجشنبه ", name: "رفقای پنجشنبه" },
      { userId: OWNER },
    );
    expect(id).toBeTruthy();
    // spaces → dashes, @ stripped, Persian preserved
    expect(handle).toBe("رفقای-پنجشنبه");
  });

  it("canonicalizes Arabic kaf/yeh so they collide with Persian", async () => {
    // Arabic kaf (ك) and yeh (ي) must normalize to Persian ک / ی
    const { handle } = await createGroup(
      { handle: "كتابخواني", name: "کتاب‌خوانی" },
      { userId: OWNER },
    );
    expect(handle).toBe("کتابخوانی");
  });

  it("rejects a duplicate handle", async () => {
    await createGroup({ handle: "cafe", name: "کافه" }, { userId: OWNER });
    await expect(
      createGroup({ handle: "cafe", name: "کافهٔ دیگر" }, { userId: OTHER }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });

  it("rejects a too-short handle", async () => {
    await expect(
      createGroup({ handle: "ab", name: "گروه" }, { userId: OWNER }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });

  it("rejects a too-short name", async () => {
    await expect(
      createGroup({ handle: "valid-handle", name: "x" }, { userId: OWNER }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });

  it("defaults to public + open", async () => {
    const { id } = await createGroup({ handle: "defaults", name: "پیش‌فرض" }, { userId: OWNER });
    const [g] = await listMyGroups({ userId: OWNER });
    expect(g?.id).toBe(id);
    expect(g?.visibility).toBe("public");
    expect(g?.joinPolicy).toBe("open");
  });

  it("stores the emblem art choice", async () => {
    await createGroup(
      {
        handle: "with-emblem",
        name: "با نشان",
        artChoice: { kind: "sticker", id: 7, version: "v1" },
      },
      { userId: OWNER },
    );
    const [g] = await listMyGroups({ userId: OWNER });
    expect(g?.artChoice).toMatchObject({ kind: "sticker", id: 7 });
  });
});

describe("listMyGroups", () => {
  it("is owner-scoped", async () => {
    await createGroup({ handle: "mine", name: "مال من" }, { userId: OWNER });
    await createGroup({ handle: "theirs", name: "مال دیگری" }, { userId: OTHER });

    const mine = await listMyGroups({ userId: OWNER });
    expect(mine).toHaveLength(1);
    expect(mine[0]?.handle).toBe("mine");
  });
});
