import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { devResetUserStore, devCreateUser } from "../auth/dev-store";
import { devResetProfileStore, devGetProfile } from "./dev-store";
import { getUserProfile, updateUserProfile, updateUserProfileIfUnchanged } from "./usecase";

beforeEach(() => {
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
  devResetUserStore();
  devResetProfileStore();
});

afterEach(() => {
  delete process.env.AUTH_DEV_MODE;
});

describe("updateUserProfileIfUnchanged (PR08)", () => {
  it("saves when the loaded version is still current", async () => {
    const u = devCreateUser({ identifierHash: "pc1", isEmail: false, displayName: "سارا" });
    const loaded = await getUserProfile(u.id);
    const res = await updateUserProfileIfUnchanged(u.id, { firstNameFa: "سارا" }, loaded.updatedAt);
    expect(res.status).toBe("updated");
    if (res.status === "updated") {
      expect(res.profile.firstNameFa).toBe("سارا");
      expect(res.rejected).toEqual([]);
    }
  });

  it("refuses a stale write and returns the current server version", async () => {
    const u = devCreateUser({ identifierHash: "pc2", isEmail: false, displayName: "سارا" });
    const tabA = await getUserProfile(u.id);
    const tabB = await getUserProfile(u.id);

    // Tab A saves first.
    const first = await updateUserProfileIfUnchanged(u.id, { firstNameFa: "سارا" }, tabA.updatedAt);
    expect(first.status).toBe("updated");

    // Tab B still holds the old version → conflict, and its input is NOT written.
    const second = await updateUserProfileIfUnchanged(u.id, { firstNameFa: "مریم" }, tabB.updatedAt);
    expect(second.status).toBe("conflict");
    if (second.status === "conflict") {
      expect(second.current.firstNameFa).toBe("سارا");
    }
    expect(devGetProfile(u.id)?.firstNameFa).toBe("سارا");
  });

  it("after reviewing the server version, saving again with the new version succeeds", async () => {
    const u = devCreateUser({ identifierHash: "pc3", isEmail: false, displayName: "سارا" });
    const tabA = await getUserProfile(u.id);
    const tabB = await getUserProfile(u.id);
    await updateUserProfileIfUnchanged(u.id, { firstNameFa: "سارا" }, tabA.updatedAt);

    const conflict = await updateUserProfileIfUnchanged(u.id, { firstNameFa: "مریم" }, tabB.updatedAt);
    expect(conflict.status).toBe("conflict");
    if (conflict.status !== "conflict") return;

    const retry = await updateUserProfileIfUnchanged(
      u.id,
      { firstNameFa: "مریم" },
      conflict.current.updatedAt,
    );
    expect(retry.status).toBe("updated");
    expect(devGetProfile(u.id)?.firstNameFa).toBe("مریم");
  });

  it("a conflict is never reported as success and never overwrites the other tab", async () => {
    const u = devCreateUser({ identifierHash: "pc4", isEmail: false, displayName: "سارا" });
    const loaded = await getUserProfile(u.id);
    await updateUserProfile(u.id, { bio: "نسخهٔ تب اول" });

    const res = await updateUserProfileIfUnchanged(u.id, { bio: "نسخهٔ تب دوم" }, loaded.updatedAt);
    expect(res.status).toBe("conflict");
    expect(devGetProfile(u.id)?.bio).toBe("نسخهٔ تب اول");
  });

  it("still reports rejected fields on a successful conditional save", async () => {
    const u = devCreateUser({ identifierHash: "pc5", isEmail: false, displayName: "سارا" });
    const loaded = await getUserProfile(u.id);
    const res = await updateUserProfileIfUnchanged(
      u.id,
      { firstNameFa: "سارا", birthDate: "2999-01-01" },
      loaded.updatedAt,
    );
    expect(res.status).toBe("updated");
    if (res.status === "updated") {
      expect(res.rejected).toContain("birthDate");
      expect(res.profile.birthDate).toBeNull();
    }
  });
});
