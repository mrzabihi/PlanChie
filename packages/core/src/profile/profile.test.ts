import { beforeEach, afterEach, describe, it, expect } from "vitest";
import { getUserProfile, updateUserProfile } from "./usecase";
import { devResetProfileStore } from "./dev-store";

beforeEach(() => {
  process.env.AUTH_DEV_MODE = "1";
  delete process.env.NODE_ENV;
  devResetProfileStore();
});

afterEach(() => {
  delete process.env.AUTH_DEV_MODE;
  devResetProfileStore();
});

describe("updateUserProfile / getUserProfile", () => {
  it("stores and returns a full identity record", async () => {
    const r = await updateUserProfile("u1", {
      firstNameFa: "علی",
      lastNameFa: "ذبیحی",
      firstNameEn: "Ali",
      lastNameEn: "Zabihi",
      birthDate: "1997-07-06",
      fatherNameFa: "رضا",
      nationalId: "0011223344",
      cityFa: "تهران",
    });
    expect(r.rejected).toEqual([]);

    const p = await getUserProfile("u1");
    expect(p.firstNameFa).toBe("علی");
    expect(p.lastNameEn).toBe("Zabihi");
    expect(p.birthDate).toBe("1997-07-06");
    expect(p.nationalIdEnc).toBe("0011223344");
  });

  it("is scoped per user (no cross-account read)", async () => {
    await updateUserProfile("u1", { firstNameFa: "علی" });
    await updateUserProfile("u2", { firstNameFa: "مریم" });
    expect((await getUserProfile("u1")).firstNameFa).toBe("علی");
    expect((await getUserProfile("u2")).firstNameFa).toBe("مریم");
    expect((await getUserProfile("u3")).firstNameFa).toBeNull();
  });

  it("rejects malformed birth dates and future dates", async () => {
    const bad = await updateUserProfile("u1", { birthDate: "2023-02-31" });
    expect(bad.rejected).toContain("birthDate");
    expect(bad.profile.birthDate).toBeNull();

    const future = await updateUserProfile("u1", { birthDate: "2999-01-01" });
    expect(future.rejected).toContain("birthDate");
    expect(future.profile.birthDate).toBeNull();
  });

  it("rejects a non-10-digit national id", async () => {
    const r = await updateUserProfile("u1", { nationalId: "12345" });
    expect(r.rejected).toContain("nationalId");
    expect(r.profile.nationalIdEnc).toBeNull();
  });

  it("rejects external avatar URLs (privacy: no image beacons)", async () => {
    const r = await updateUserProfile("u1", { avatarUrl: "https://evil.example/x.png" });
    expect(r.rejected).toContain("avatarUrl");
    expect(r.profile.avatarUrl).toBeNull();

    const ok = await updateUserProfile("u1", { avatarUrl: "/brand/avatars/chiyo.png" });
    expect(ok.rejected).toEqual([]);
    expect(ok.profile.avatarUrl).toBe("/brand/avatars/chiyo.png");
  });

  it("trims and blanks become null", async () => {
    const r = await updateUserProfile("u1", { firstNameFa: "   ", lastNameFa: "  ذبیحی  " });
    expect(r.profile.firstNameFa).toBeNull();
    expect(r.profile.lastNameFa).toBe("ذبیحی");
  });
});
