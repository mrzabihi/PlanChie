import { describe, it, expect } from "vitest";
import { safeNextPath, loginHref, DEFAULT_AFTER_LOGIN } from "./redirect";

describe("safeNextPath", () => {
  it("accepts a normal internal path", () => {
    expect(safeNextPath("/plans/abc")).toBe("/plans/abc");
    expect(safeNextPath("/discover?world=night")).toBe("/discover?world=night");
  });

  it("falls back when empty or missing", () => {
    expect(safeNextPath(undefined)).toBe(DEFAULT_AFTER_LOGIN);
    expect(safeNextPath(null)).toBe(DEFAULT_AFTER_LOGIN);
    expect(safeNextPath("")).toBe(DEFAULT_AFTER_LOGIN);
  });

  it("rejects absolute external URLs", () => {
    expect(safeNextPath("https://evil.com")).toBe(DEFAULT_AFTER_LOGIN);
    expect(safeNextPath("http://evil.com/x")).toBe(DEFAULT_AFTER_LOGIN);
  });

  it("rejects protocol-relative URLs", () => {
    expect(safeNextPath("//evil.com")).toBe(DEFAULT_AFTER_LOGIN);
    expect(safeNextPath("//evil.com/path")).toBe(DEFAULT_AFTER_LOGIN);
  });

  it("rejects backslash tricks", () => {
    expect(safeNextPath("/\\evil.com")).toBe(DEFAULT_AFTER_LOGIN);
  });

  it("rejects scheme smuggling", () => {
    expect(safeNextPath("/javascript:alert(1)")).toBe(DEFAULT_AFTER_LOGIN);
    expect(safeNextPath("/data:text/html,x")).toBe(DEFAULT_AFTER_LOGIN);
  });

  it("rejects control characters and whitespace", () => {
    expect(safeNextPath("/plans\n/evil")).toBe(DEFAULT_AFTER_LOGIN);
    expect(safeNextPath("/plans /evil")).toBe(DEFAULT_AFTER_LOGIN);
    expect(safeNextPath("/plans\t/evil")).toBe(DEFAULT_AFTER_LOGIN);
  });

  it("does not bounce back into the auth flow", () => {
    expect(safeNextPath("/auth")).toBe(DEFAULT_AFTER_LOGIN);
    expect(safeNextPath("/auth?next=/x")).toBe(DEFAULT_AFTER_LOGIN);
    expect(safeNextPath("/api/auth/otp")).toBe(DEFAULT_AFTER_LOGIN);
  });

  it("strips a trailing hash fragment", () => {
    expect(safeNextPath("/plans/abc#section")).toBe("/plans/abc");
  });

  it("honours a custom fallback", () => {
    expect(safeNextPath("https://evil.com", "/discover")).toBe("/discover");
  });
});

describe("loginHref", () => {
  it("returns the bare auth path with no next", () => {
    expect(loginHref()).toBe("/auth");
    expect(loginHref("")).toBe("/auth");
  });

  it("encodes a validated next", () => {
    expect(loginHref("/plans/abc")).toBe("/auth?next=%2Fplans%2Fabc");
  });

  it("drops an unsafe next", () => {
    expect(loginHref("https://evil.com")).toBe("/auth");
    expect(loginHref("//evil.com")).toBe("/auth");
  });
});
