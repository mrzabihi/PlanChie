import { describe, expect, it } from "vitest";
import {
  issueReauthToken,
  REAUTH_TTL_MS,
  verifyReauthToken,
} from "./reauth.usecase";

describe("fresh-auth proof (ST08)", () => {
  it("accepts a token issued for the same user before expiry", () => {
    const now = 1_700_000_000_000;
    const token = issueReauthToken("user-1", now);
    expect(verifyReauthToken(token, "user-1", now + 1000)).toBe(true);
  });

  it("rejects an expired token", () => {
    const now = 1_700_000_000_000;
    const token = issueReauthToken("user-1", now);
    expect(verifyReauthToken(token, "user-1", now + REAUTH_TTL_MS + 1)).toBe(false);
  });

  it("rejects a token issued for another user", () => {
    const token = issueReauthToken("user-1");
    expect(verifyReauthToken(token, "user-2")).toBe(false);
  });

  it("rejects a tampered signature or malformed token", () => {
    const token = issueReauthToken("user-1");
    expect(verifyReauthToken(`${token}x`, "user-1")).toBe(false);
    expect(verifyReauthToken("not-a-token", "user-1")).toBe(false);
    expect(verifyReauthToken(null, "user-1")).toBe(false);
    expect(verifyReauthToken("", "user-1")).toBe(false);
  });
});
