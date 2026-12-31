/**
 * A06 — permission gating for the plans review action.
 *
 * `admin.plan.moderate` is the only key that unlocks approve / request_revision
 * / reject. The page derives `canReview` from it and the API route re-checks it
 * server-side. This test pins the role → review matrix so a role change cannot
 * silently widen editorial power.
 */
import { describe, expect, it } from "vitest";
import { can, effectivePermissions, permissionsForRole } from "@planchie/core/admin";

function canReview(role: Parameters<typeof permissionsForRole>[0]) {
  return permissionsForRole(role).has("admin.plan.moderate");
}

describe("plans review permissions", () => {
  it("only super_admin can moderate plans", () => {
    expect(canReview("super_admin")).toBe(true);
    expect(canReview("content_editor")).toBe(false);
    expect(canReview("support_agent")).toBe(false);
    expect(canReview("finance_officer")).toBe(false);
    expect(canReview("viewer")).toBe(false);
  });

  it("every role can still read plans", () => {
    for (const role of ["super_admin", "content_editor", "support_agent", "finance_officer", "viewer"] as const) {
      expect(permissionsForRole(role).has("admin.plan.read")).toBe(true);
    }
  });

  it("a grant override can give content_editor moderate without widening read", () => {
    const perms = effectivePermissions(["content_editor"], [
      { permissionKey: "admin.plan.moderate", granted: true },
    ]);
    expect(perms.has("admin.plan.moderate")).toBe(true);
    expect(perms.has("admin.plan.read")).toBe(true);
  });

  it("a revoke override removes moderate from super_admin", () => {
    const perms = effectivePermissions(["super_admin"], [
      { permissionKey: "admin.plan.moderate", granted: false },
    ]);
    expect(perms.has("admin.plan.moderate")).toBe(false);
  });

  it("can() agrees with permissionsForRole for moderate", () => {
    expect(can("super_admin", "admin.plan.moderate")).toBe(true);
    expect(can("viewer", "admin.plan.moderate")).toBe(false);
  });
});
