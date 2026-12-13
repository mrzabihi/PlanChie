import { beforeEach, afterEach, describe, expect, it } from "vitest";
import { devCreateUser, devGetUser, devResetUserStore, devSetUserHandle } from "../auth/dev-store";
import { renameUserHandle } from "./user-rename.usecase";

beforeEach(() => {
  process.env.AUTH_DEV_MODE = "1";
  devResetUserStore();
});

afterEach(() => {
  delete process.env.AUTH_DEV_MODE;
  devResetUserStore();
});

function makeUser(handle?: string): string {
  const u = devCreateUser({ identifierHash: `hash-${Math.random()}`, isEmail: false });
  if (handle) devSetUserHandle(u.id, handle);
  return u.id;
}

describe("admin user rename", () => {
  it("renames a user and records before/after", async () => {
    const userId = makeUser("old_handle_1");
    const r = await renameUserHandle({
      adminId: "admin-1",
      userId,
      newUsername: "new_handle_1",
      reason: "درخواست کاربر",
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.before).toBe("old_handle_1");
      expect(r.after).toBe("new_handle_1");
    }
    expect(devGetUser(userId)?.handle).toBe("new_handle_1");
  });

  it("canonicalizes the new handle (Persian digits, @, case)", async () => {
    const userId = makeUser("old_handle_2");
    const r = await renameUserHandle({
      adminId: "admin-1",
      userId,
      newUsername: "@Ali۱۲۳۴۵۶۷",
      reason: "اصلاح نام",
    });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.after).toBe("ali1234567");
  });

  it("rejects a taken handle with a clean error (no throw)", async () => {
    makeUser("taken_handle");
    const userId = makeUser("someone_else");
    const r = await renameUserHandle({
      adminId: "admin-1",
      userId,
      newUsername: "taken_handle",
      reason: "درخواست کاربر",
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe("taken");
  });

  it("rejects an invalid handle", async () => {
    const userId = makeUser("valid_handle");
    const r = await renameUserHandle({
      adminId: "admin-1",
      userId,
      newUsername: "ab",
      reason: "درخواست کاربر",
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe("invalid");
  });

  it("requires a reason", async () => {
    const userId = makeUser("valid_handle_2");
    const r = await renameUserHandle({
      adminId: "admin-1",
      userId,
      newUsername: "another_handle",
      reason: "  ",
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe("reason_required");
  });

  it("returns not_found for an unknown user", async () => {
    const r = await renameUserHandle({
      adminId: "admin-1",
      userId: "00000000-0000-0000-0000-000000000000",
      newUsername: "whatever_1",
      reason: "درخواست کاربر",
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe("not_found");
  });

  it("is a no-op when the handle is unchanged", async () => {
    const userId = makeUser("same_handle");
    const r = await renameUserHandle({
      adminId: "admin-1",
      userId,
      newUsername: "same_handle",
      reason: "درخواست کاربر",
    });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.before).toBe(r.after);
  });
});
