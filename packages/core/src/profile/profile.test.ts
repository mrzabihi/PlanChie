import { beforeEach, afterEach, describe, it, expect } from "vitest";
import { getUserProfile, updateUserProfile, updateAccountEmail, getProfileCompletion } from "./usecase";
import { devResetProfileStore } from "./dev-store";
import { devCreateUser, devGetUser, devResetUserStore } from "../auth/dev-store";

beforeEach(() => {
  process.env.AUTH_DEV_MODE = "1";
  delete process.env.NODE_ENV;
  devResetProfileStore();
  devResetUserStore();
});

afterEach(() => {
  delete process.env.AUTH_DEV_MODE;
  devResetProfileStore();
  devResetUserStore();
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

  it("persists an initials avatar token and a photo route (deliberate image)", async () => {
    const initials = await updateUserProfile("u1", { avatarUrl: "initials:c6a154" });
    expect(initials.rejected).toEqual([]);
    expect(initials.profile.avatarUrl).toBe("initials:c6a154");

    const photo = await updateUserProfile("u1", { avatarUrl: "/api/profile/photo" });
    expect(photo.rejected).toEqual([]);
    expect(photo.profile.avatarUrl).toBe("/api/profile/photo");
  });

  it("national ID never scores toward completion (PR02)", async () => {
    // A fresh user with only a national ID saved must still be 0/6.
    const before = await getProfileCompletion("u1");
    expect(before.completedCount).toBe(0);
    expect(before.missingFields.map((m) => m.key)).not.toContain("nationalId");

    await updateUserProfile("u1", { nationalId: "0011223344" });
    const after = await getProfileCompletion("u1");
    expect(after.completedCount).toBe(0);
    expect(after.percent).toBe(0);
    expect(after.isComplete).toBe(false);
  });

  it("a persisted avatar satisfies the deliberate-image completion criterion", async () => {
    // Fill the other five criteria, then confirm the image criterion flips.
    await updateUserProfile("u1", {
      firstNameFa: "علی",
      lastNameFa: "ذبیحی",
      provinceFa: "تهران",
      cityFa: "تهران",
      bio: "عاشق تجربه‌های تازه",
    });
    const before = await getProfileCompletion("u1");
    expect(before.missingFields.map((m) => m.key)).toContain("image");

    await updateUserProfile("u1", { avatarUrl: "/brand/avatars/01.webp" });
    const after = await getProfileCompletion("u1");
    expect(after.missingFields.map((m) => m.key)).not.toContain("image");
  });

  it("keeps a multi-part Persian name intact and never guesses the English name (PR03)", async () => {
    const r = await updateUserProfile("u1", {
      firstNameFa: "محمد حسین",
      lastNameFa: "آقا محمدی",
    });
    expect(r.rejected).toEqual([]);
    expect(r.profile.firstNameFa).toBe("محمد حسین");
    expect(r.profile.lastNameFa).toBe("آقا محمدی");
    // No transliteration: the English fields stay null unless the member types them.
    expect(r.profile.firstNameEn).toBeNull();
    expect(r.profile.lastNameEn).toBeNull();
  });

  it("stores a date-only birth date without any timezone shift (PR03)", async () => {
    // 1 Farvardin 1400 = 2021-03-21; the stored value is the exact ISO day.
    const r = await updateUserProfile("u1", { birthDate: "2021-03-21" });
    expect(r.rejected).toEqual([]);
    expect(r.profile.birthDate).toBe("2021-03-21");
    // Reading it back in a different host timezone must not move the day.
    const p = await getUserProfile("u1");
    expect(p.birthDate).toBe("2021-03-21");
  });

  it("trims and blanks become null", async () => {
    const r = await updateUserProfile("u1", { firstNameFa: "   ", lastNameFa: "  ذبیحی  " });
    expect(r.profile.firstNameFa).toBeNull();
    expect(r.profile.lastNameFa).toBe("ذبیحی");
  });

  it("stores bilingual city / province / country", async () => {
    const r = await updateUserProfile("u1", {
      cityFa: "تهران",
      cityEn: "Tehran",
      provinceFa: "تهران",
      provinceEn: "Tehran",
      countryFa: "ایران",
      countryEn: "Iran",
    });
    expect(r.rejected).toEqual([]);
    const p = await getUserProfile("u1");
    expect(p.cityFa).toBe("تهران");
    expect(p.cityEn).toBe("Tehran");
    expect(p.provinceFa).toBe("تهران");
    expect(p.provinceEn).toBe("Tehran");
    expect(p.countryFa).toBe("ایران");
    expect(p.countryEn).toBe("Iran");
  });

  it("rejects a city that does not belong to the supplied province (PR06)", async () => {
    const r = await updateUserProfile("u1", { provinceFa: "تهران", cityFa: "تبریز" });
    expect(r.rejected).toContain("cityFa");
    expect(r.profile.cityFa).toBeNull();
    expect(r.profile.provinceFa).toBe("تهران");
  });

  it("rejects an unknown province (PR06)", async () => {
    const r = await updateUserProfile("u1", { provinceFa: "استان ناموجود", cityFa: "تهران" });
    expect(r.rejected).toContain("provinceFa");
    expect(r.profile.provinceFa).toBeNull();
  });

  it("accepts a valid province/city pair and canonicalizes Arabic glyphs (PR06)", async () => {
    const r = await updateUserProfile("u1", { provinceFa: "آذربایجان شرقی", cityFa: "بستان آباد" });
    expect(r.rejected).toEqual([]);
    expect(r.profile.cityFa).toBe("بستان‌آباد");
  });

  it("accepts a generated initials avatar token", async () => {
    const r = await updateUserProfile("u1", { avatarUrl: "initials:c6a154" });
    expect(r.rejected).toEqual([]);
    expect(r.profile.avatarUrl).toBe("initials:c6a154");
  });

  it("rejects a malformed initials token", async () => {
    const r = await updateUserProfile("u1", { avatarUrl: "initials:not-a-color" });
    expect(r.rejected).toContain("avatarUrl");
  });

  it("rejects a relative path that is not rooted", async () => {
    const r = await updateUserProfile("u1", { avatarUrl: "brand/avatars/x.webp" });
    expect(r.rejected).toContain("avatarUrl");
  });
});

describe("updateAccountEmail", () => {
  it("validates email shape", async () => {
    const bad = await updateAccountEmail("u1", "not-an-email");
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.reason).toBe("invalid");
  });

  it("rejects an email already used by another user", async () => {
    const first = devCreateUser({ identifierHash: "a@example.com", isEmail: true });
    const second = devCreateUser({ identifierHash: "h2", isEmail: false });
    const res = await updateAccountEmail(second.id, "a@example.com");
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe("taken");
    // The original owner keeps it.
    expect(devGetUser(first.id)?.email).toBe("a@example.com");
  });

  it("sets a fresh email and normalizes to lowercase", async () => {
    const u = devCreateUser({ identifierHash: "h3", isEmail: false });
    const res = await updateAccountEmail(u.id, "  New@Example.COM ");
    expect(res.ok).toBe(true);
    expect(devGetUser(u.id)?.email).toBe("new@example.com");
  });
});
