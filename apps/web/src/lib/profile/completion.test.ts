import { describe, expect, it } from "vitest";
import type { UserProfile } from "@planchie/core";
import { computeProfileCompletion } from "./completion";

function profile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    firstNameFa: null,
    lastNameFa: null,
    firstNameEn: null,
    lastNameEn: null,
    birthDate: null,
    fatherNameFa: null,
    nationalIdEnc: null,
    avatarUrl: null,
    cityFa: null,
    cityEn: null,
    provinceFa: null,
    provinceEn: null,
    countryFa: null,
    countryEn: null,
    bio: null,
    updatedAt: 0,
    ...overrides,
  };
}

describe("computeProfileCompletion", () => {
  it("returns 0% for an empty profile with all six labels missing", () => {
    const c = computeProfileCompletion(profile());
    expect(c.percent).toBe(0);
    expect(c.filled).toBe(0);
    expect(c.total).toBe(6);
    expect(c.missingLabels).toEqual([
      "نام",
      "نام خانوادگی",
      "تاریخ تولد",
      "شهر",
      "دربارهٔ من",
      "تصویر پروفایل",
    ]);
  });

  it("returns 100% for a fully filled profile", () => {
    const c = computeProfileCompletion(
      profile({
        firstNameFa: "علی",
        lastNameFa: "ضیایی",
        birthDate: "1990-03-21",
        cityFa: "تهران",
        bio: "hello",
        avatarUrl: "/a.png",
      }),
    );
    expect(c.percent).toBe(100);
    expect(c.filled).toBe(6);
    expect(c.missingLabels).toEqual([]);
  });

  it("computes the right fraction and names only the missing fields", () => {
    const c = computeProfileCompletion(profile({ firstNameFa: "علی", cityFa: "تهران" }));
    expect(c.filled).toBe(2);
    expect(c.percent).toBe(33);
    expect(c.missingLabels).toEqual(["نام خانوادگی", "تاریخ تولد", "دربارهٔ من", "تصویر پروفایل"]);
  });
});
