/**
 * P0-1 — admin CSP: nonce-based scripts, no framing, no objects.
 */
import { describe, expect, it } from "vitest";
import { buildAdminCsp, createNonce } from "./csp";

describe("P0-1 — admin CSP", () => {
  it("locks down framing, objects and base", () => {
    const csp = buildAdminCsp("abc", false);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("default-src 'self'");
  });

  it("uses a nonce and no unsafe-inline in script-src", () => {
    const csp = buildAdminCsp("abc", false);
    const scriptSrc = csp.split(";").find((d) => d.trim().startsWith("script-src")) ?? "";
    expect(scriptSrc).toContain("'nonce-abc'");
    expect(scriptSrc).not.toContain("'unsafe-inline'");
  });

  it("adds unsafe-eval only in development", () => {
    expect(buildAdminCsp("abc", true)).toContain("'unsafe-eval'");
    expect(buildAdminCsp("abc", false)).not.toContain("'unsafe-eval'");
  });

  it("createNonce returns a URL-safe base64 string", () => {
    expect(createNonce()).toMatch(/^[A-Za-z0-9+/]+={0,2}$/);
  });
});
