/**
 * Admin middleware must gate every panel route on cookie presence. A missing
 * prefix means an unauthenticated visitor reaches the page shell (the page
 * guard still protects data, but the route should redirect at the edge).
 */
import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "./middleware";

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
  "/integrations",
  "/maps",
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
});
