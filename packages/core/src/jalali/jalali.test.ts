import { describe, it, expect } from "vitest";
import {
  toJalali,
  toGregorian,
  isLeapJalali,
  jalaliMonthLength,
  jalaliMonthName,
  jalaliWeekday,
  formatJalali,
  faDigits,
} from "./jalali";

describe("toJalali / toGregorian anchors", () => {
  // Nowruz anchors (well-known civic dates).
  it.each([
    [2021, 3, 21, 1400, 1, 1],
    [2022, 3, 21, 1401, 1, 1],
    [2025, 3, 21, 1404, 1, 1],
    [2020, 3, 20, 1399, 1, 1],
  ] as const)("gregorian %s-%s-%s → jalali %s-%s-%s", (gy, gm, gd, jy, jm, jd) => {
    expect(toJalali(gy, gm, gd)).toEqual({ jy, jm, jd });
    expect(toGregorian(jy, jm, jd)).toEqual({ gy, gm, gd });
  });

  // Classic non-Nowruz vector: 20 Aug 1989 = 29 Mordad 1368.
  it("converts a mid-year date", () => {
    expect(toJalali(1989, 8, 20)).toEqual({ jy: 1368, jm: 5, jd: 29 });
    expect(toGregorian(1368, 5, 29)).toEqual({ gy: 1989, gm: 8, gd: 20 });
  });
});

describe("roundtrip", () => {
  it("is lossless across a wide Gregorian range", () => {
    for (let gy = 1970; gy <= 2050; gy += 1) {
      for (const [gm, gd] of [
        [1, 1],
        [3, 1],
        [6, 15],
        [12, 31],
      ] as const) {
        const j = toJalali(gy, gm, gd);
        expect(toGregorian(j.jy, j.jm, j.jd)).toEqual({ gy, gm, gd });
      }
    }
  });
});

describe("leap years", () => {
  it("recognises known leap and non-leap years", () => {
    expect(isLeapJalali(1399)).toBe(true);
    expect(isLeapJalali(1403)).toBe(true);
    expect(isLeapJalali(1400)).toBe(false);
    expect(isLeapJalali(1401)).toBe(false);
    expect(isLeapJalali(1402)).toBe(false);
  });

  it("gives Esfand 29 or 30 days accordingly", () => {
    expect(jalaliMonthLength(1399, 12)).toBe(30);
    expect(jalaliMonthLength(1400, 12)).toBe(29);
    expect(jalaliMonthLength(1400, 6)).toBe(31);
    expect(jalaliMonthLength(1400, 7)).toBe(30);
  });
});

describe("weekday", () => {
  it("1 Farvardin 1400 was a Sunday (یکشنبه = 1)", () => {
    expect(jalaliWeekday(1400, 1, 1)).toBe(1);
  });

  it("cycles across a full week", () => {
    // 1..7 Farvardin 1400 = یکشنبه … شنبه
    const days = [1, 2, 3, 4, 5, 6, 0];
    for (let d = 1; d <= 7; d += 1) {
      expect(jalaliWeekday(1400, 1, d)).toBe(days[d - 1]);
    }
  });
});

describe("formatting", () => {
  it("formats with Persian digits and month names", () => {
    expect(jalaliMonthName(9)).toBe("آذر");
    expect(formatJalali(1405, 9, 15)).toBe("۱۵ آذر ۱۴۰۵");
    expect(faDigits(1405)).toBe("۱۴۰۵");
    expect(faDigits(0)).toBe("۰");
  });
});
