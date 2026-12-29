/**
 * Admin middleware must gate every panel route on cookie presence. A missing
 * prefix means an unauthenticated visitor reaches the page shell (the page
 * guard still protects data, but the route should redirect at the edge).
 */
import { describe, expect, it } from "vitest";
import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { NextRequest } from "next/server";
import { middleware } from "./middleware";

const ROOT = process.cwd();
const APP_DIR = join(ROOT, "apps/admin/src/app");

/**
 * Public pages that must stay reachable without a session. `/` is a pure
 * redirector (it sends a guest to /login and a signed-in admin to /dashboard),
 * so it is safe to leave ungated at the edge.
 */
const PUBLIC_PAGES = new Set(["/login", "/"]);

/**
 * Walk the app directory and return every page route as a URL path. Route
 * groups like `(panel)` do not appear in the URL, so they are stripped.
 */
function pageRoutes(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      pageRoutes(full, out);
    } else if (name === "page.tsx") {
      const rel = relative(APP_DIR, dir).split("\\").join("/");
      const url = rel
        .split("/")
        .filter((seg) => seg && !(seg.startsWith("(") && seg.endsWith(")")))
        .join("/");
      out.push(`/${url}`);
    }
  }
  return out;
}

function req(path: string): NextRequest {
  return new NextRequest(`http://localhost:3001${path}`, { method: "GET" });
}

const PANEL_ROUTES = [
  "/dashboard",
  "/users",
  "/plans",
  "/groups",
  "/invitations",
  "/calendar",
  "/passports",
  "/reputation",
  "/operations",
  "/tickets",
  "/staff",
  "/roles",
  "/settings",
  "/settings/security",
  "/integrations",
  "/maps",
  "/surprise-wheel",
  "/faq",
  "/analytics",
  "/approvals",
  "/audit",
  "/finance",
  "/setup",
];

describe("admin middleware — protected prefixes", () => {
  it("redirects every panel route to /login without a session cookie", () => {
    for (const path of PANEL_ROUTES) {
      const res = middleware(req(path));
      expect(res.status, path).toBe(307);
      expect(res.headers.get("location"), path).toContain("/login");
    }
  });

  it("lets /login through without a session cookie", () => {
    const res = middleware(req("/login"));
    expect(res.status).toBe(200);
  });

  it("lets a panel route through when the session cookie is present", () => {
    const r = req("/dashboard");
    r.cookies.set("planchie_admin_session", "present");
    const res = middleware(r);
    expect(res.status).toBe(200);
  });

  it("every page route in the app directory is protected (no route can be added unprotected)", () => {
    const routes = pageRoutes(APP_DIR);
    expect(routes.length).toBeGreaterThanOrEqual(20);
    const unprotected: string[] = [];
    for (const path of routes) {
      if (PUBLIC_PAGES.has(path)) continue;
      const res = middleware(req(path));
      if (res.status !== 307 || !res.headers.get("location")?.includes("/login")) {
        unprotected.push(path);
      }
    }
    expect(unprotected).toEqual([]);
  });

  it("the hardcoded PANEL_ROUTES list matches the real app directory", () => {
    const routes = pageRoutes(APP_DIR).filter((p) => !PUBLIC_PAGES.has(p));
    expect(new Set(routes)).toEqual(new Set(PANEL_ROUTES));
  });
});
