/**
 * SE04 — private app routes carry `Cache-Control: private, no-store` so the
 * browser HTTP cache can never replay account A's HTML to account B.
 */
import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "./middleware";

function req(path: string): NextRequest {
  return new NextRequest(`http://localhost:3000${path}`, { method: "GET" });
}

describe("SE04 — middleware private no-store", () => {
  it("marks private app routes private, no-store", () => {
    for (const path of ["/passport", "/profile", "/home", "/discover", "/settings", "/notifications"]) {
      const res = middleware(req(path));
      expect(res.headers.get("cache-control"), path).toBe("private, no-store");
    }
  });

  it("leaves public surfaces without a private no-store header", () => {
    for (const path of ["/", "/magazine", "/offline"]) {
      const res = middleware(req(path));
      expect(res.headers.get("cache-control"), path).not.toBe("private, no-store");
    }
  });

  it("does not mark API routes as private HTML", () => {
    const res = middleware(req("/api/search?q=x"));
    expect(res.headers.get("cache-control")).not.toBe("private, no-store");
  });
});
