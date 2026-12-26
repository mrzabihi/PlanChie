/**
 * P1-5 — RBAC route matrix.
 *
 * Contract for every admin API route:
 *   1. It authenticates the caller (an auth marker is present) unless it is
 *      one of the two public auth endpoints.
 *   2. A mutating route (POST/PUT/PATCH/DELETE) checks a permission — either
 *      directly in the route or inside the core use-case it calls.
 *
 * Plus the pure permission-model invariants: viewer is read-only, super_admin
 * holds everything, overrides cannot widen beyond the catalog, and every
 * maker-checker permission is a real catalog entry.
 */
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import {
  ADMIN_PERMISSIONS,
  ADMIN_ROLES,
  MAKER_CHECKER_PERMISSIONS,
  can,
  effectivePermissions,
  isMakerChecker,
  permissionsForRole,
} from "@planchie/core/admin";

const ROOT = process.cwd();
const API_DIR = join(ROOT, "apps/admin/src/app/api");

/** Public by design: login issues a session, logout clears one. */
const PUBLIC_ROUTES = new Set([
  "apps/admin/src/app/api/auth/login/route.ts",
  "apps/admin/src/app/api/auth/logout/route.ts",
]);

/**
 * Mutating routes whose permission check lives in the core use-case they call
 * (the route only authenticates + validates). Each entry names the use-case
 * that enforces the permission.
 */
const CORE_ENFORCED: Record<string, string> = {
  "apps/admin/src/app/api/approvals/route.ts": "createApprovalRequest (actorHas)",
  "apps/admin/src/app/api/approvals/[id]/route.ts": "approveRequest/rejectRequest (actorHas)",
  "apps/admin/src/app/api/setup/complete/route.ts": "completeAdminSetup (self, mustChangePassword)",
};

const AUTH_MARKERS = [
  "getCurrentAdmin",
  "isInternalAdminAuthorized",
  "ADMIN_SERVICE_TOKEN",
  "validateAdminSession",
  "requireAdmin",
];

const PERMISSION_MARKERS = [
  "effectivePermissions",
  "requirePermission",
  "permissionsForRoles",
  "permissions.has",
  "canWithOverrides",
];

function walk(dir: string, out: string[]): void {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (name === "route.ts") out.push(full);
  }
}

function adminRoutes(): string[] {
  const out: string[] = [];
  walk(API_DIR, out);
  return out.map((f) => relative(ROOT, f).split("\\").join("/"));
}

describe("P1-5 — admin RBAC route matrix", () => {
  const routes = adminRoutes();

  it("finds the admin API routes", () => {
    expect(routes.length).toBeGreaterThanOrEqual(10);
  });

  it("every non-public admin route authenticates the caller", () => {
    const missing: string[] = [];
    for (const rel of routes) {
      if (PUBLIC_ROUTES.has(rel)) continue;
      const src = readFileSync(join(ROOT, rel), "utf8");
      if (!AUTH_MARKERS.some((m) => src.includes(m))) missing.push(rel);
    }
    expect(missing).toEqual([]);
  });

  it("every mutating admin route checks a permission (directly or in core)", () => {
    const missing: string[] = [];
    for (const rel of routes) {
      if (PUBLIC_ROUTES.has(rel)) continue;
      const src = readFileSync(join(ROOT, rel), "utf8");
      const mutates = /export async function (POST|PUT|PATCH|DELETE)/.test(src);
      if (!mutates) continue;
      if (CORE_ENFORCED[rel]) continue;
      if (!PERMISSION_MARKERS.some((m) => src.includes(m))) missing.push(rel);
    }
    expect(missing).toEqual([]);
  });

  it("the core-enforced allowlist only names real routes", () => {
    for (const rel of Object.keys(CORE_ENFORCED)) {
      expect(routes).toContain(rel);
    }
  });
});

describe("P1-5 — permission model invariants", () => {
  it("viewer holds only read permissions", () => {
    for (const p of permissionsForRole("viewer")) {
      expect(p.endsWith(".read")).toBe(true);
    }
  });

  it("super_admin holds every catalog permission", () => {
    const all = permissionsForRole("super_admin");
    for (const p of ADMIN_PERMISSIONS) expect(all.has(p)).toBe(true);
  });

  it("no non-super role holds a maker-checker permission it should not", () => {
    // finance_officer legitimately holds refund/settle; content_editor and
    // support_agent must not hold any maker-checker permission.
    for (const role of ["content_editor", "support_agent", "viewer"] as const) {
      for (const p of MAKER_CHECKER_PERMISSIONS) {
        expect(can(role, p)).toBe(false);
      }
    }
  });

  it("every maker-checker permission is in the catalog", () => {
    const catalog = new Set<string>(ADMIN_PERMISSIONS);
    for (const p of MAKER_CHECKER_PERMISSIONS) {
      expect(catalog.has(p)).toBe(true);
      expect(isMakerChecker(p)).toBe(true);
    }
  });

  it("an override cannot grant an unknown permission key", () => {
    const perms = effectivePermissions(["viewer"], [
      { permissionKey: "admin.everything", granted: true },
    ]);
    expect(perms.has("admin.everything" as never)).toBe(false);
    expect(perms.size).toBe(permissionsForRole("viewer").size);
  });

  it("a revoke override removes a permission the role holds", () => {
    const perms = effectivePermissions(["content_editor"], [
      { permissionKey: "admin.content.publish", granted: false },
    ]);
    expect(perms.has("admin.content.publish")).toBe(false);
  });

  it("every role in ADMIN_ROLES resolves to a permission set", () => {
    for (const role of ADMIN_ROLES) {
      expect(permissionsForRole(role).size).toBeGreaterThan(0);
    }
  });
});
