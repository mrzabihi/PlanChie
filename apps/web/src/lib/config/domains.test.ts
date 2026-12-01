import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

/**
 * The domains module reads process.env at import time, so each test re-imports
 * it after setting the relevant env vars.
 */
async function loadDomains(env: Record<string, string | undefined>) {
  vi.resetModules();
  for (const [k, v] of Object.entries(env)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  return import("./domains");
}

describe("normalizeHost", () => {
  it("lowercases and strips port", async () => {
    const { normalizeHost } = await loadDomains({});
    expect(normalizeHost("App.PlanChie.com:3000")).toBe("app.planchie.com");
    expect(normalizeHost("planchie.com:443")).toBe("planchie.com");
  });

  it("strips a trailing dot and handles empty", async () => {
    const { normalizeHost } = await loadDomains({});
    expect(normalizeHost("planchie.com.")).toBe("planchie.com");
    expect(normalizeHost(null)).toBe("");
    expect(normalizeHost(undefined)).toBe("");
  });
});

describe("surfaceForHost", () => {
  const saved = { ...process.env };
  afterEach(() => {
    process.env = { ...saved };
  });

  it("returns app when host routing is not configured (local dev)", async () => {
    const { surfaceForHost, hasHostRouting } = await loadDomains({
      LANDING_HOST: undefined,
      APP_HOST: undefined,
    });
    expect(hasHostRouting()).toBe(false);
    expect(surfaceForHost("localhost:3000")).toBe("app");
    expect(surfaceForHost("anything")).toBe("app");
  });

  it("distinguishes landing vs app when configured", async () => {
    const { surfaceForHost, hasHostRouting } = await loadDomains({
      LANDING_HOST: "planchie.com",
      APP_HOST: "app.planchie.com",
    });
    expect(hasHostRouting()).toBe(true);
    expect(surfaceForHost("planchie.com")).toBe("landing");
    expect(surfaceForHost("PLANCHIE.COM:443")).toBe("landing");
    expect(surfaceForHost("app.planchie.com")).toBe("app");
    expect(surfaceForHost("app.planchie.com:3000")).toBe("app");
  });

  it("treats unknown hosts as app", async () => {
    const { surfaceForHost } = await loadDomains({
      LANDING_HOST: "planchie.com",
      APP_HOST: "app.planchie.com",
    });
    expect(surfaceForHost("preview-123.vercel.app")).toBe("app");
  });
});

describe("url builders", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("builds absolute landing and app urls from env", async () => {
    const { landingUrl, appUrl, authUrl } = await loadDomains({
      NEXT_PUBLIC_LANDING_ORIGIN: "https://planchie.com",
      NEXT_PUBLIC_APP_ORIGIN: "https://app.planchie.com",
    });
    expect(landingUrl("/")).toBe("https://planchie.com/");
    expect(appUrl("/discover")).toBe("https://app.planchie.com/discover");
    expect(authUrl()).toBe("https://app.planchie.com/auth");
    expect(authUrl("/plans/abc")).toBe(
      "https://app.planchie.com/auth?next=%2Fplans%2Fabc",
    );
  });

  it("defaults both origins to localhost for zero-config dev", async () => {
    const { landingUrl, appUrl } = await loadDomains({
      NEXT_PUBLIC_LANDING_ORIGIN: undefined,
      NEXT_PUBLIC_APP_ORIGIN: undefined,
    });
    expect(landingUrl("/")).toBe("http://localhost:3000/");
    expect(appUrl("/home")).toBe("http://localhost:3000/home");
  });
});
