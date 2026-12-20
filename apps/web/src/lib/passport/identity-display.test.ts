import { describe, expect, it } from "vitest";
import {
  allowedCity,
  identityCompletionHref,
  isValidBirthDate,
  missingIdentityFields,
} from "./identity-display";

const NOW = Date.UTC(2026, 11, 19, 12, 0, 0);

describe("PS02: نمایش هویت دوزبانه", () => {
  it("تاریخ تولد معتبر و غیرآینده را می‌پذیرد", () => {
    expect(isValidBirthDate("1990-05-14", NOW)).toBe(true);
    expect(isValidBirthDate("2026-12-19", NOW)).toBe(true);
  });

  it("تاریخ تولد نامعتبر یا آینده را رد می‌کند", () => {
    expect(isValidBirthDate("2023-02-31", NOW)).toBe(false);
    expect(isValidBirthDate("2027-01-01", NOW)).toBe(false);
    expect(isValidBirthDate("۱۴۰۵/۰۹/۱۵", NOW)).toBe(false);
    expect(isValidBirthDate(null, NOW)).toBe(false);
  });

  it("شهر مجاز استان را برمی‌گرداند و شهر نامجاز را رد می‌کند", () => {
    expect(allowedCity("تهران", "تهران")).toBe("تهران");
    expect(allowedCity("شیراز", "تهران")).toBeNull();
    expect(allowedCity("تهران", "استان ناموجود")).toBeNull();
    expect(allowedCity("  ", "تهران")).toBeNull();
  });

  it("بدون استان، شهر تمیزشده را می‌پذیرد", () => {
    expect(allowedCity("  شیراز ", null)).toBe("شیراز");
  });

  it("فیلدهای مفقود را برای تکمیل گزارش می‌کند", () => {
    const missing = missingIdentityFields(
      {
        firstNameFa: "سارا",
        lastNameFa: "",
        firstNameEn: null,
        lastNameEn: "Ahmadi",
        birthDate: "2023-02-31",
        cityFa: "شیراز",
        provinceFa: "تهران",
      },
      NOW,
    );
    expect(missing).toEqual(["lastNameFa", "firstNameEn", "birthDate", "cityFa"]);
  });

  it("هویت کامل هیچ فیلد مفقودی ندارد", () => {
    const missing = missingIdentityFields(
      {
        firstNameFa: "سارا",
        lastNameFa: "احمدی",
        firstNameEn: "Sara",
        lastNameEn: "Ahmadi",
        birthDate: "1990-05-14",
        cityFa: "تهران",
        provinceFa: "تهران",
      },
      NOW,
    );
    expect(missing).toEqual([]);
  });

  it("پیوند تکمیل به فیلد درست اشاره می‌کند", () => {
    expect(identityCompletionHref("birthDate")).toBe("/profile?field=birthDate");
  });
});
