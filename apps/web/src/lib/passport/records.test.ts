import { describe, expect, it } from "vitest";
import { buildPassportRecords, recordYear, resolvePassportView, toAsciiDigits } from "./records";
import type { PassportBookData } from "./book-types";

const book: PassportBookData = {
  pages: [
    {
      pageNo: 1,
      stamps: [
        {
          stampId: "PC-001",
          date: "۱۵ آذر ۱۴۰۵",
          serial: "000001",
          city: "تهران",
          planId: "plan-a",
          issuedAt: "2026-12-01T10:00:00.000Z",
        },
        {
          stampId: "PC-002",
          date: "۱۰ آذر ۱۴۰۵",
          serial: "000002",
          city: null,
          planId: null,
          issuedAt: "2026-12-05T10:00:00.000Z",
        },
      ],
    },
    {
      pageNo: 2,
      stamps: [
        {
          stampId: "PC-003",
          date: "۱ آذر ۱۴۰۵",
          serial: "000003",
          city: "شیراز",
          planId: "plan-b",
          issuedAt: "2026-11-20T10:00:00.000Z",
        },
      ],
    },
  ],
  total: 3,
  newlyIssued: [],
};

describe("passport records list (PS08)", () => {
  it("flattens every page into one list, newest first", () => {
    const records = buildPassportRecords(book);
    expect(records).toHaveLength(3);
    expect(records.map((r) => r.stampId)).toEqual(["PC-002", "PC-001", "PC-003"]);
    expect(records[0]?.pageNo).toBe(1);
    expect(records[2]?.pageNo).toBe(2);
  });

  it("keeps the serial tiebreak stable when issuedAt is equal", () => {
    const same: PassportBookData = {
      pages: [
        {
          pageNo: 1,
          stamps: [
            { stampId: "PC-009", date: "x", serial: "000009", city: null, planId: null, issuedAt: "2026-12-01T10:00:00.000Z" },
            { stampId: "PC-004", date: "x", serial: "000004", city: null, planId: null, issuedAt: "2026-12-01T10:00:00.000Z" },
          ],
        },
      ],
      total: 2,
      newlyIssued: [],
    };
    expect(buildPassportRecords(same).map((r) => r.serial)).toEqual(["000004", "000009"]);
  });

  it("returns an empty list for an empty book", () => {
    expect(buildPassportRecords({ pages: [], total: 0, newlyIssued: [] })).toEqual([]);
  });

  it("reduced motion defaults to the list view", () => {
    expect(resolvePassportView({ motion: "reduce", preference: null })).toBe("list");
    expect(resolvePassportView({ motion: "full", preference: null })).toBe("booklet");
  });

  it("an explicit choice always wins over the motion default", () => {
    expect(resolvePassportView({ motion: "reduce", preference: "booklet" })).toBe("booklet");
    expect(resolvePassportView({ motion: "full", preference: "list" })).toBe("list");
  });

  it("extracts the year from Persian-digit dates (the year filter must work)", () => {
    expect(recordYear("۱۵ آذر ۱۴۰۵")).toBe("1405");
    expect(recordYear("۱ آذر ۱۴۰۴")).toBe("1404");
    expect(recordYear("no year here")).toBeNull();
    expect(toAsciiDigits("۱۴۰۵")).toBe("1405");
  });
});
