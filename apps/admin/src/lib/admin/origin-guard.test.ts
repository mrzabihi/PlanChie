import { describe, expect, it } from "vitest";
import { guardOrigin } from "./origin-guard";

/**
 * CSRF / Origin guard (SEC-H6 / S04). These tests exercise the pure decision
 * logic against synthetic Request objects — no server needed.
 */

function req(method: string, url: string, headers: Record<string, string> = {}): Request {
  return new Request(url, { method, headers });
}

const BASE = "https://admin.planchie.com/api/auth/login";

describe("guardOrigin (SEC-H6)", () => {
  it("allows safe methods regardless of origin", () => {
    expect(guardOrigin(req("GET", BASE, { origin: "https://evil.example" }))).toBeNull();
    expect(guardOrigin(req("HEAD", BASE))).toBeNull();
  });

  it("allows a same-origin mutating request", () => {
    expect(guardOrigin(req("POST", BASE, { origin: "https://admin.planchie.com" }))).toBeNull();
  });

  it("rejects a cross-origin mutating request", () => {
    const res = guardOrigin(req("POST", BASE, { origin: "https://evil.example" }));
    expect(res).not.toBeNull();
    expect(res!.status).toBe(403);
  });

  it("falls back to Referer when Origin is absent", () => {
    expect(
      guardOrigin(req("POST", BASE, { referer: "https://admin.planchie.com/some/page" })),
    ).toBeNull();
    const bad = guardOrigin(req("POST", BASE, { referer: "https://evil.example/x" }));
    expect(bad!.status).toBe(403);
  });

  it("allows a non-browser client with neither Origin nor Referer", () => {
    // curl / node fetch / server-to-server: no ambient cookie → no CSRF vector.
    expect(guardOrigin(req("POST", BASE))).toBeNull();
  });

  it("guards PUT, PATCH and DELETE too", () => {
    for (const method of ["PUT", "PATCH", "DELETE"]) {
      const res = guardOrigin(req(method, BASE, { origin: "https://evil.example" }));
      expect(res!.status).toBe(403);
    }
  });
});
