import { describe, expect, it } from "vitest";
import { buildAccountExport, type ExportInput } from "./export-payload";

function baseInput(): ExportInput {
  return {
    exportedAt: "2026-12-16T00:00:00.000Z",
    account: {
      displayName: "سارا",
      handle: "sara",
      email: "sara@example.com",
      role: "user",
      createdAt: 1_700_000_000_000,
    },
    profile: {
      firstNameFa: "سارا",
      lastNameFa: "احمدی",
      firstNameEn: null,
      lastNameEn: null,
      birthDate: null,
      fatherNameFa: null,
      nationalIdEnc: "enc:secret-ciphertext",
      avatarUrl: null,
      cityFa: "تهران",
      cityEn: null,
      provinceFa: null,
      provinceEn: null,
      countryFa: null,
      countryEn: null,
      bio: null,
      updatedAt: 1_700_000_000_000,
    },
    plans: [
      {
        id: "plan-1",
        title: "پیاده‌روی عصر جمعه",
        status: "published",
        visibility: "public",
        priceModel: "free",
        createdAt: new Date("2026-12-01T10:00:00.000Z"),
      },
    ],
    notifications: [
      {
        id: "n-1",
        kind: "plan_reminder",
        title: "یادآوری",
        body: "فردا قرار داری",
        href: "/plans/plan-1",
        read: false,
        createdAt: "2026-12-15T10:00:00.000Z",
      },
    ],
    notificationPreference: { pushEnabled: true, emailEnabled: false, smsEnabled: false },
    sessions: [
      {
        id: "s-1",
        createdAt: 1_700_000_000_000,
        lastSeenAt: 1_700_000_100_000,
        expiresAt: 1_700_200_000_000,
        revokedAt: null,
        current: true,
      },
    ],
  };
}

describe("account export payload (ST08)", () => {
  it("includes the caller's own readable data with ISO dates", () => {
    const out = buildAccountExport(baseInput());
    expect(out.account?.email).toBe("sara@example.com");
    expect(out.plans[0]?.createdAt).toBe("2026-12-01T10:00:00.000Z");
    expect(out.sessions[0]?.createdAt).toBe(new Date(1_700_000_000_000).toISOString());
    expect(out.sessions[0]?.current).toBe(true);
    expect(out.notificationPreference).toEqual({
      pushEnabled: true,
      emailEnabled: false,
      smsEnabled: false,
    });
  });

  it("never includes the encrypted national-id ciphertext", () => {
    const out = buildAccountExport(baseInput());
    expect(out.profile).not.toBeNull();
    expect(out.profile?.nationalIdEnc).toBeUndefined();
    expect(JSON.stringify(out)).not.toContain("secret-ciphertext");
  });

  it("never includes session tokens or hashes", () => {
    const out = buildAccountExport(baseInput());
    const keys = Object.keys(out.sessions[0] ?? {});
    expect(keys).not.toContain("token");
    expect(keys).not.toContain("sessionHash");
    expect(keys).not.toContain("userAgent");
    expect(keys).not.toContain("ipHash");
  });

  it("handles a missing profile without throwing", () => {
    const input = baseInput();
    input.profile = null;
    const out = buildAccountExport(input);
    expect(out.profile).toBeNull();
  });
});
