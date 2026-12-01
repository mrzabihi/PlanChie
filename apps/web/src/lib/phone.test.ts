import { describe, expect, it } from "vitest";
import { COUNTRIES, DEFAULT_COUNTRY, maskPhone, normalizePhone, toAsciiDigits } from "./phone";

const IR = DEFAULT_COUNTRY;

describe("toAsciiDigits", () => {
  it("converts Persian digits", () => {
    expect(toAsciiDigits("۰۹۱۲۱۲۳۴۵۶۷")).toBe("09121234567");
  });
  it("converts Arabic-Indic digits", () => {
    expect(toAsciiDigits("٠٩١٢١٢٣٤٥٦٧")).toBe("09121234567");
  });
  it("leaves ASCII digits untouched", () => {
    expect(toAsciiDigits("09121234567")).toBe("09121234567");
  });
});

describe("normalizePhone (Iran)", () => {
  const cases: Array<[string, string]> = [
    ["09121234567", "+989121234567"],
    ["9121234567", "+989121234567"],
    ["+989121234567", "+989121234567"],
    ["00989121234567", "+989121234567"],
    ["۰۹۱۲۱۲۳۴۵۶۷", "+989121234567"],
    ["٠٩١٢١٢٣٤٥٦٧", "+989121234567"],
    ["0912 123 4567", "+989121234567"],
    ["0912-123-4567", "+989121234567"],
    ["(0912) 123 4567", "+989121234567"],
    ["+98 912 123 4567", "+989121234567"],
  ];

  it.each(cases)("normalizes %s → %s", (input, expected) => {
    const r = normalizePhone(input, IR);
    expect(r.ok).toBe(true);
    expect(r.e164).toBe(expected);
  });

  it("does not double the country code", () => {
    const r = normalizePhone("+98989121234567", IR);
    // 98989121234567 → strip +98 → 989121234567 (11 digits) is invalid,
    // so it should fail rather than silently produce a wrong number.
    expect(r.ok).toBe(false);
  });

  it("rejects too-short numbers", () => {
    expect(normalizePhone("0912", IR).ok).toBe(false);
  });

  it("rejects numbers not starting with 9", () => {
    expect(normalizePhone("0212345678", IR).ok).toBe(false);
  });

  it("rejects empty input", () => {
    expect(normalizePhone("", IR).ok).toBe(false);
  });
});

describe("normalizePhone (other countries)", () => {
  it("normalizes a Turkish number", () => {
    const TR = COUNTRIES.find((c) => c.code === "TR")!;
    expect(normalizePhone("+905321234567", TR).e164).toBe("+905321234567");
    expect(normalizePhone("5321234567", TR).e164).toBe("+905321234567");
  });
});

describe("maskPhone", () => {
  it("masks the middle digits", () => {
    expect(maskPhone("+989121234567")).toBe("+989 ••• 4567");
  });
});
