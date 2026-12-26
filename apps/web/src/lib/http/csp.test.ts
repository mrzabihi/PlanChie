/**
 * P0-1 — CSP is set on every web response, carries a per-request nonce, and
 * locks down framing/objects/base.
 */
import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "@/middleware";
import { buildWebCsp, createNonce } from "./csp";

function req(path: string): NextRequest {
  return new NextRequest(`http://localhost:3000${path}`, { method: "GET" });
}

describe("P0-1 — web CSP", () => {
  it("sets a CSP header with frame-ancestors none and object-src none", () => {
    const res = middleware(req("/"));
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("default-src 'self'");
  });

  it("uses a fresh nonce per request and never unsafe-inline in script-src", () => {
    const a = middleware(req("/"));
    const b = middleware(req("/"));
    const cspA = a.headers.get("content-security-policy") ?? "";
    const cspB = b.headers.get("content-security-policy") ?? "";
    expect(cspA).not.toBe(cspB);
    const scriptSrc = cspA.split(";").find((d) => d.trim().startsWith("script-src")) ?? "";
    expect(scriptSrc).toContain("'nonce-");
    expect(scriptSrc).not.toContain("'unsafe-inline'");
  });

  it("allows the Neshan map origins and blob workers", () => {
    const csp = buildWebCsp("abc", false);
    expect(csp).toContain("https://static.neshan.org");
    expect(csp).toContain("worker-src 'self' blob:");
  });

  it("adds unsafe-eval only in development", () => {
    expect(buildWebCsp("abc", true)).toContain("'unsafe-eval'");
    expect(buildWebCsp("abc", false)).not.toContain("'unsafe-eval'");
  });

  it("createNonce returns a URL-safe base64 string", () => {
    const n = createNonce();
    expect(n).toMatch(/^[A-Za-z0-9+/]+={0,2}$/);
    expect(n.length).toBeGreaterThanOrEqual(16);
  });
});
