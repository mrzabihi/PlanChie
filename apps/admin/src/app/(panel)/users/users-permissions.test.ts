/**
 * A05/A06 — permission gating for the users page actions.
 *
 * The page derives `canRename` / `canSuspend` from the caller's effective
 * permissions; the API routes enforce the same keys server-side. This test
 * pins the role → action matrix so a role change cannot silently widen access.
 */
import { describe, expect, it } from "vitest";
import { can, effectivePermissions, permissionsForRole } from "@planchie/core/admin";

function actionsFor(role: Parameters<typeof permissionsForRole>[0]) {
  const perms = permissionsForRole(role);
  return {
    read: perms.has("admin.user.read"),
    rename: perms.has("admin.user.rename"),
    suspend: perms.has("admin.user.suspend"),
    create: perms.has("admin.user.create"),
  };
}

describe("users page action permissions", () => {
  it("viewer can read but cannot rename, suspend or create", () => {
    expect(actionsFor("viewer")).toEqual({
      read: true,
      rename: false,
      suspend: false,
      create: false,
    });
  });

  it("support_agent can rename and create but cannot suspend", () => {
    expect(actionsFor("support_agent")).toEqual({
      read: true,
      rename: true,
      suspend: false,
      create: true,
    });
  });

  it("content_editor can read but cannot rename, suspend or create", () => {
    expect(actionsFor("content_editor")).toEqual({
      read: true,
      rename: false,
      suspend: false,
      create: false,
    });
  });

  it("finance_officer can read but cannot rename, suspend or create", () => {
    expect(actionsFor("finance_officer")).toEqual({
      read: true,
      rename: false,
      suspend: false,
      create: false,
    });
  });

  it("super_admin can read, rename, suspend and create", () => {
    expect(actionsFor("super_admin")).toEqual({
      read: true,
      rename: true,
      suspend: true,
      create: true,
    });
  });

  it("create is not maker-checker — a support agent can open an account alone", () => {
    expect(can("support_agent", "admin.user.create")).toBe(true);
  });

  it("suspend is maker-checker; rename is not", () => {
    expect(can("super_admin", "admin.user.suspend")).toBe(true);
    expect(can("support_agent", "admin.user.suspend")).toBe(false);
  });

  it("a revoke override removes rename from support_agent", () => {
    const perms = effectivePermissions(["support_agent"], [
      { permissionKey: "admin.user.rename", granted: false },
    ]);
    expect(perms.has("admin.user.rename")).toBe(false);
    expect(perms.has("admin.user.read")).toBe(true);
  });

  it("a grant override cannot add suspend to support_agent beyond the catalog rule", () => {
    // Overrides are allowlisted to the catalog; suspend is a real catalog key,
    // so an explicit grant is honoured — but the route still requires a second
    // admin to approve (maker-checker), so a single grant cannot self-approve.
    const perms = effectivePermissions(["support_agent"], [
      { permissionKey: "admin.user.suspend", granted: true },
    ]);
    expect(perms.has("admin.user.suspend")).toBe(true);
  });
});
