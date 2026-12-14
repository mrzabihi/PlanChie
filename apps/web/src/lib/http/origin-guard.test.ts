import { describe, expect, it } from "vitest";
import { checkOrigin } from "./origin-guard";

const BASE = "https://app.planchie.com/api/plans";

function headers(init: Record<string, string> = {}) {
  const map = new Map(Object.entries(init).map(([k, v]) => [k.toLowerCase(), v]));
  return { get: (name: string) => map.get(name.toLowerCase()) ?? null };
}

describe("web origin guard (CSRF)", () => {
  it("allows safe methods regardless of origin", () => {
    expect(checkOrigin("GET", BASE, headers({ origin: "https://evil.example" })).ok).toBe(true);
  });

  it("allows a same-origin mutating request", () => {
    expect(checkOrigin("POST", BASE, headers({ origin: "https://app.planchie.com" })).ok).toBe(
      true,
    );
  });

  it("rejects a cross-origin mutating request", () => {
    const res = checkOrigin("POST", BASE, headers({ origin: "https://evil.example" }));
    expect(res.ok).toBe(false);
    expect(res.status).toBe(403);
    expect(res.body?.code).toBe("CSRF");
  });

  it("falls back to Referer when Origin is absent", () => {
    expect(
      checkOrigin("PATCH", BASE, headers({ referer: "https://app.planchie.com/plans/1" })).ok,
    ).toBe(true);
    expect(
      checkOrigin("DELETE", BASE, headers({ referer: "https://evil.example/x" })).ok,
    ).toBe(false);
  });

  it("allows a non-browser client (no Origin, no Referer) — e.g. the admin bridge", () => {
    expect(checkOrigin("POST", BASE, headers()).ok).toBe(true);
  });

  it("covers every mutating verb", () => {
    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
      expect(checkOrigin(method, BASE, headers({ origin: "https://evil.example" })).ok).toBe(false);
    }
  });
});
