import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { devCreateUser, devResetUserStore } from "../auth/dev-store";
import { devResetAdminStore } from "./dev-store";
import {
  canWithOverrides,
  effectivePermissions,
  permissionsForRoles,
  type PermissionOverride,
} from "./permissions";
import {
  filterProvisionableUsers,
  permissionCatalog,
  provisionAdmin,
  searchProvisionableUsersDev,
  setAdminSuspended,
  updateAdminPermissions,
  type PlatformUserRow,
} from "./provision.usecase";
import { findAdminById, findAdminByUserId } from "./repository";

/**
 * Admin IAM (task #27): provisioning from an existing platform user, per-admin
 * permission overrides, and the read-only default. Runs on the dev no-DB path.
 */

const SECRET_KEYS = ["NODE_ENV", "AUTH_DEV_MODE"] as const;
let saved: Record<string, string | undefined> = {};

beforeEach(() => {
  saved = Object.fromEntries(SECRET_KEYS.map((k) => [k, process.env[k]]));
  devResetAdminStore();
  devResetUserStore();
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
});

afterEach(() => {
  for (const k of SECRET_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

function makeUser(displayName: string) {
  return devCreateUser({
    identifierHash: `hash-${displayName}`,
    isEmail: false,
    displayName,
  });
}

// ── Permission overrides ────────────────────────────────────────────────────

describe("effectivePermissions", () => {
  it("a viewer plus one granted write permission gets exactly that write", () => {
    const overrides: PermissionOverride[] = [
      { permissionKey: "admin.plan.moderate", granted: true },
    ];
    const perms = effectivePermissions(["viewer"], overrides);
    expect(perms.has("admin.plan.moderate")).toBe(true);
    // Still no other write permission.
    expect(perms.has("admin.user.suspend")).toBe(false);
    expect(perms.has("admin.finance.settle")).toBe(false);
  });

  it("a revoke override removes a permission the role would grant", () => {
    // content_editor can publish; revoke it.
    const overrides: PermissionOverride[] = [
      { permissionKey: "admin.content.publish", granted: false },
    ];
    const perms = effectivePermissions(["content_editor"], overrides);
    expect(perms.has("admin.content.publish")).toBe(false);
    // Other content permissions remain.
    expect(perms.has("admin.content.write")).toBe(true);
  });

  it("ignores unknown permission keys (a stale row cannot widen access)", () => {
    const perms = effectivePermissions(["viewer"], [
      { permissionKey: "admin.everything.forever", granted: true },
    ]);
    expect(perms.size).toBe(permissionsForRoles(["viewer"]).size);
  });

  it("canWithOverrides mirrors effectivePermissions", () => {
    expect(
      canWithOverrides(["viewer"], [{ permissionKey: "admin.flag.write", granted: true }], "admin.flag.write"),
    ).toBe(true);
    expect(canWithOverrides(["viewer"], [], "admin.flag.write")).toBe(false);
  });
});

// ── Provisioning ────────────────────────────────────────────────────────────

describe("provisionAdmin", () => {
  it("creates an invited admin linked to an existing user, read-only by default", async () => {
    const user = makeUser("سارا");
    const result = await provisionAdmin({
      userId: user.id,
      username: "sara_admin",
      actorId: "actor-1",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.admin.status).toBe("invited");
    expect(result.admin.userId).toBe(user.id);
    expect(result.admin.roles).toEqual(["viewer"]);
    expect(result.admin.mustChangePassword).toBe(true);
    expect(result.admin.mfaEnabled).toBe(false);
    // A one-time credential is returned and stored only as a hash.
    expect(result.temporaryCredential).toMatch(/^PC-/);
    expect(result.admin.tempCredentialHash).not.toBeNull();
    expect(result.admin.tempCredentialHash).not.toBe(result.temporaryCredential);
  });

  it("refuses to provision a user that does not exist", async () => {
    const result = await provisionAdmin({
      userId: "00000000-0000-4000-8000-000000000000",
      username: "ghost",
      actorId: "actor-1",
    });
    expect(result).toEqual({ ok: false, reason: "user_not_found" });
  });

  it("refuses to provision the same user twice (one admin per user)", async () => {
    const user = makeUser("رضا");
    const first = await provisionAdmin({ userId: user.id, username: "reza_a", actorId: "a" });
    expect(first.ok).toBe(true);

    const second = await provisionAdmin({ userId: user.id, username: "reza_b", actorId: "a" });
    expect(second).toEqual({ ok: false, reason: "already_admin" });
  });

  it("refuses a duplicate username", async () => {
    const u1 = makeUser("علی");
    const u2 = makeUser("حسن");
    await provisionAdmin({ userId: u1.id, username: "shared_name", actorId: "a" });
    const dup = await provisionAdmin({ userId: u2.id, username: "shared_name", actorId: "a" });
    expect(dup).toEqual({ ok: false, reason: "username_taken" });
  });

  it("rejects an invalid role", async () => {
    const user = makeUser("نازنین");
    const result = await provisionAdmin({
      userId: user.id,
      username: "nazanin",
      roles: ["not_a_role" as never],
      actorId: "a",
    });
    expect(result).toEqual({ ok: false, reason: "invalid_role" });
  });

  it("findAdminByUserId resolves the provisioned admin", async () => {
    const user = makeUser("مریم");
    const result = await provisionAdmin({ userId: user.id, username: "maryam", actorId: "a" });
    expect(result.ok).toBe(true);
    const found = await findAdminByUserId(user.id);
    expect(found?.username).toBe("maryam");
  });
});

// ── Permission updates + suspension ─────────────────────────────────────────

describe("updateAdminPermissions", () => {
  it("persists overrides and they take effect", async () => {
    const user = makeUser("کاوه");
    const result = await provisionAdmin({ userId: user.id, username: "kaveh", actorId: "a" });
    if (!result.ok) throw new Error("provision failed");

    await updateAdminPermissions(result.admin.id, [
      { permissionKey: "admin.plan.moderate", granted: true },
    ]);

    const reloaded = await findAdminById(result.admin.id);
    expect(reloaded?.permissionOverrides).toEqual([
      { permissionKey: "admin.plan.moderate", granted: true },
    ]);
    const perms = effectivePermissions(reloaded!.roles, reloaded!.permissionOverrides);
    expect(perms.has("admin.plan.moderate")).toBe(true);
  });

  it("drops unknown permission keys before persisting", async () => {
    const user = makeUser("لیلا");
    const result = await provisionAdmin({ userId: user.id, username: "leila", actorId: "a" });
    if (!result.ok) throw new Error("provision failed");

    await updateAdminPermissions(result.admin.id, [
      { permissionKey: "admin.bogus.key", granted: true },
      { permissionKey: "admin.flag.read", granted: true },
    ]);
    const reloaded = await findAdminById(result.admin.id);
    expect(reloaded?.permissionOverrides).toEqual([
      { permissionKey: "admin.flag.read", granted: true },
    ]);
  });
});

describe("setAdminSuspended", () => {
  it("suspends and reactivates an admin", async () => {
    const user = makeUser("بهرام");
    const result = await provisionAdmin({ userId: user.id, username: "bahram", actorId: "a" });
    if (!result.ok) throw new Error("provision failed");

    await setAdminSuspended(result.admin.id, true);
    expect((await findAdminById(result.admin.id))?.status).toBe("suspended");

    await setAdminSuspended(result.admin.id, false);
    expect((await findAdminById(result.admin.id))?.status).toBe("active");
  });
});

// ── Search + catalog ────────────────────────────────────────────────────────

describe("searchProvisionableUsersDev", () => {
  it("finds users by display name and flags existing admins", async () => {
    const user = makeUser("فرشته");
    makeUser("پرویز");
    await provisionAdmin({ userId: user.id, username: "fereshteh", actorId: "a" });

    const all = searchProvisionableUsersDev("");
    expect(all.length).toBeGreaterThanOrEqual(2);

    const fereshteh = all.find((u) => u.id === user.id);
    expect(fereshteh?.isAdmin).toBe(true);

    const byName = searchProvisionableUsersDev("پرویز");
    expect(byName.some((u) => u.displayName === "پرویز")).toBe(true);
  });
});

describe("filterProvisionableUsers", () => {
  it("filters bridge rows by name, excludes deleted, and flags admins", async () => {
    const user = makeUser("شیرین");
    await provisionAdmin({ userId: user.id, username: "shirin", actorId: "a" });

    const rows: PlatformUserRow[] = [
      { id: user.id, displayName: "شیرین", role: "user", status: "active" },
      { id: "u2", displayName: "کوروش", role: "user", status: "active" },
      { id: "u3", displayName: "حذف‌شده", role: "user", status: "deleted" },
    ];

    const all = filterProvisionableUsers(rows, "");
    expect(all.map((u) => u.id)).not.toContain("u3"); // deleted excluded
    expect(all.find((u) => u.id === user.id)?.isAdmin).toBe(true);
    expect(all.find((u) => u.id === "u2")?.isAdmin).toBe(false);

    const byName = filterProvisionableUsers(rows, "کوروش");
    expect(byName).toHaveLength(1);
    expect(byName[0]?.id).toBe("u2");
  });
});

describe("permissionCatalog", () => {
  it("groups every permission by its domain", () => {
    const catalog = permissionCatalog();
    expect(catalog.length).toBeGreaterThan(20);
    const finance = catalog.filter((c) => c.group === "finance");
    expect(finance.some((c) => c.key === "admin.finance.settle")).toBe(true);
  });
});
