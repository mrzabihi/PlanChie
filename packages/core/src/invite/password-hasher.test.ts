import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password-hasher";

describe("password hasher (scrypt fallback for Argon2id)", () => {
  it("hashes and verifies the correct password", async () => {
    const stored = await hashPassword("رمز-امن-1234");
    expect(stored).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    await expect(verifyPassword("رمز-امن-1234", stored)).resolves.toBe(true);
  });

  it("rejects the wrong password", async () => {
    const stored = await hashPassword("رمز-امن-1234");
    await expect(verifyPassword("رمز-غلط", stored)).resolves.toBe(false);
  });

  it("produces a different salt each time (same password → different hash)", async () => {
    const a = await hashPassword("same");
    const b = await hashPassword("same");
    expect(a).not.toEqual(b);
    await expect(verifyPassword("same", a)).resolves.toBe(true);
    await expect(verifyPassword("same", b)).resolves.toBe(true);
  });

  it("returns false for a malformed stored value", async () => {
    await expect(verifyPassword("x", "not-a-real-hash")).resolves.toBe(false);
    await expect(verifyPassword("x", "argon2$salt$hash")).resolves.toBe(false);
    await expect(verifyPassword("x", "scrypt$short$hash")).resolves.toBe(false);
  });
});
