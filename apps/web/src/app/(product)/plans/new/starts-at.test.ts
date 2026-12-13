import { describe, expect, it } from "vitest";
import {
  composeStartsAt,
  formatStartsSummary,
  parseStartsAt,
  tehranTodayJalali,
} from "./starts-at";

/**
 * The wizard's «چه زمانی» step must keep its canonical value in the exact
 * `YYYY-MM-DDTHH:mm` shape the draft API stores. These tests lock that contract
 * and the Jalali round-trip, so a future refactor of the picker cannot silently
 * change the stored format.
 */
describe("parseStartsAt", () => {
  it("parses a canonical value into Jalali date + time", () => {
    // 2026-12-20 is 29 Azar 1405 in the Jalali calendar.
    const p = parseStartsAt("2026-12-20T18:30");
    expect(p).not.toBeNull();
    expect(p).toMatchObject({ jy: 1405, jm: 9, jd: 29, hh: 18, mm: 30 });
  });

  it("returns null for empty, malformed, or out-of-range values", () => {
    expect(parseStartsAt("")).toBeNull();
    expect(parseStartsAt("2026-12-20")).toBeNull();
    expect(parseStartsAt("2026-12-20T18:30:00")).toBeNull();
    expect(parseStartsAt("not-a-date")).toBeNull();
    expect(parseStartsAt("2026-12-20T24:00")).toBeNull();
    expect(parseStartsAt("2026-12-20T18:60")).toBeNull();
  });
});

describe("composeStartsAt", () => {
  it("composes the canonical string from Jalali + time", () => {
    expect(composeStartsAt(1405, 9, 29, 18, 30)).toBe("2026-12-20T18:30");
  });

  it("zero-pads month, day, hour and minute", () => {
    // 1405-01-05 → 2026-03-25; 09:05 must stay padded.
    expect(composeStartsAt(1405, 1, 5, 9, 5)).toBe("2026-03-25T09:05");
  });

  it("round-trips through parseStartsAt", () => {
    const original = "2026-12-20T18:30";
    const p = parseStartsAt(original)!;
    expect(composeStartsAt(p.jy, p.jm, p.jd, p.hh, p.mm)).toBe(original);
  });
});

describe("formatStartsSummary", () => {
  it("renders a Persian weekday + Jalali date + time", () => {
    const summary = formatStartsSummary("2026-12-20T18:30");
    expect(summary).not.toBeNull();
    // Persian digits for the time, and the Persian comma separator.
    expect(summary).toContain("۱۸:۳۰");
    expect(summary).toContain("ساعت");
    expect(summary).toContain("،");
    // No Latin digits leak into the human summary.
    expect(summary).not.toMatch(/[0-9]/);
  });

  it("returns null for an empty value", () => {
    expect(formatStartsSummary("")).toBeNull();
  });
});

describe("tehranTodayJalali", () => {
  it("derives a plausible Jalali date for a fixed instant", () => {
    // 2026-12-20T00:00:00Z is 2026-12-20 03:30 in Tehran → 29 Azar 1405.
    const j = tehranTodayJalali(new Date("2026-12-20T00:00:00Z"));
    expect(j).toMatchObject({ jy: 1405, jm: 9, jd: 29 });
  });

  it("uses the Tehran civil day, not the UTC day, near midnight", () => {
    // 2026-12-19T21:00:00Z is 2026-12-20 00:30 in Tehran → already the 20th.
    const j = tehranTodayJalali(new Date("2026-12-19T21:00:00Z"));
    expect(j).toMatchObject({ jy: 1405, jm: 9, jd: 29 });
  });
});
