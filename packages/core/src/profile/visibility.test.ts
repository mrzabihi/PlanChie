import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { devResetUserStore, devCreateUser, devSetUserHandle } from "../auth/dev-store";
import { devResetProfileStore, devUpsertProfile } from "./dev-store";
import {
  DEFAULT_PROFILE_VISIBILITY,
  applyIdentityVisibility,
  isDiscoverable,
  isFieldVisible,
  mergeVisibility,
  searchableIdentityFields,
  toVisibilityLevel,
  type ProfileVisibility,
} from "./visibility";
import {
  getMyVisibility,
  getVisibilityForUser,
  updateMyVisibility,
  visibilityFromColumns,
} from "./visibility.usecase";

beforeEach(() => {
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
  devResetUserStore();
  devResetProfileStore();
});

afterEach(() => {
  delete process.env.AUTH_DEV_MODE;
});

describe("visibility gate (pure)", () => {
  it("defaults are privacy-first", () => {
    expect(DEFAULT_PROFILE_VISIBILITY).toEqual({
      name: "public",
      handle: "public",
      avatar: "public",
      bio: "private",
      city: "private",
      birthDate: "private",
      activities: "private",
    });
  });

  it("owner always sees their own fields; others see only public", () => {
    expect(isFieldVisible("private", "owner")).toBe(true);
    expect(isFieldVisible("private", "other")).toBe(false);
    expect(isFieldVisible("public", "other")).toBe(true);
  });

  it("redacts private identity fields to null for other viewers", () => {
    const visibility: ProfileVisibility = {
      ...DEFAULT_PROFILE_VISIBILITY,
      name: "private",
      avatar: "private",
    };
    const view = applyIdentityVisibility(
      { displayName: "سارا", handle: "sara", avatarUrl: "/a.png" },
      visibility,
      "other",
    );
    expect(view).toEqual({ displayName: null, handle: "sara", avatarUrl: null });
  });

  it("owner view is never redacted", () => {
    const visibility: ProfileVisibility = {
      ...DEFAULT_PROFILE_VISIBILITY,
      name: "private",
      handle: "private",
      avatar: "private",
    };
    const identity = { displayName: "سارا", handle: "sara", avatarUrl: "/a.png" };
    expect(applyIdentityVisibility(identity, visibility, "owner")).toEqual(identity);
  });

  it("a user who hides name and handle is not discoverable", () => {
    const hidden: ProfileVisibility = {
      ...DEFAULT_PROFILE_VISIBILITY,
      name: "private",
      handle: "private",
    };
    expect(searchableIdentityFields(hidden)).toEqual({ name: false, handle: false });
    expect(isDiscoverable(hidden)).toBe(false);
    expect(isDiscoverable(DEFAULT_PROFILE_VISIBILITY)).toBe(true);
  });

  it("unknown stored values fail closed to private", () => {
    expect(toVisibilityLevel("public")).toBe("public");
    expect(toVisibilityLevel("private")).toBe("private");
    expect(toVisibilityLevel("everyone")).toBe("private");
    expect(toVisibilityLevel(null)).toBe("private");
  });

  it("mergeVisibility ignores unknown keys and invalid levels", () => {
    const next = mergeVisibility(DEFAULT_PROFILE_VISIBILITY, {
      bio: "public",
      // @ts-expect-error — deliberately invalid level
      city: "friends",
    });
    expect(next.bio).toBe("public");
    expect(next.city).toBe("private");
  });

  it("visibilityFromColumns falls back to defaults for NULL columns", () => {
    const v = visibilityFromColumns({
      nameVisibility: null,
      handleVisibility: null,
      avatarVisibility: null,
      bioVisibility: null,
      cityVisibility: null,
      birthDateVisibility: null,
      activitiesVisibility: null,
    });
    expect(v).toEqual(DEFAULT_PROFILE_VISIBILITY);
  });
});

describe("visibility use-cases (dev store)", () => {
  it("returns privacy-first defaults for a user with no stored policy", async () => {
    const u = devCreateUser({ identifierHash: "h1", isEmail: false, displayName: "سارا" });
    expect(await getMyVisibility(u.id)).toEqual(DEFAULT_PROFILE_VISIBILITY);
  });

  it("updates a single field and keeps the rest", async () => {
    const u = devCreateUser({ identifierHash: "h2", isEmail: false, displayName: "سارا" });
    const next = await updateMyVisibility(u.id, { bio: "public" });
    expect(next.bio).toBe("public");
    expect(next.name).toBe("public");
    expect(next.city).toBe("private");
  });

  it("persists the policy for the owner and for the gate", async () => {
    const u = devCreateUser({ identifierHash: "h3", isEmail: false, displayName: "سارا" });
    await updateMyVisibility(u.id, { name: "private", handle: "private" });
    expect((await getMyVisibility(u.id)).name).toBe("private");
    expect((await getVisibilityForUser(u.id)).handle).toBe("private");
  });

  it("rejects an invalid level", async () => {
    const u = devCreateUser({ identifierHash: "h4", isEmail: false, displayName: "سارا" });
    await expect(
      // @ts-expect-error — deliberately invalid level
      updateMyVisibility(u.id, { bio: "friends" }),
    ).rejects.toThrow();
  });

  it("requires a user id", async () => {
    await expect(getMyVisibility("")).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(updateMyVisibility("", { bio: "public" })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("a profile update does not reset the visibility policy", async () => {
    const u = devCreateUser({ identifierHash: "h5", isEmail: false, displayName: "سارا" });
    devSetUserHandle(u.id, "sara");
    await updateMyVisibility(u.id, { city: "public" });
    devUpsertProfile(u.id, { firstNameFa: "سارا" });
    expect((await getMyVisibility(u.id)).city).toBe("public");
  });
});
