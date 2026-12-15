import { beforeEach, describe, expect, it } from "vitest";
import {
  formatSerial,
  groupIntoPages,
  issuanceKey,
  nextPageFor,
  validatePages,
  type IssuedStamp,
  type PassportPage,
} from "./issuance";
import {
  devIssueStamp,
  devListIssuedStamps,
  devResetIssuedStampStore,
  pagesForUser,
} from "./issued-store";

function page(pageNo: number, count: number): PassportPage {
  return { pageNo, stampIds: Array.from({ length: count }, (_, i) => `PC-${pageNo}-${i}`) };
}

describe("nextPageFor — the 10-per-page rule", () => {
  it("starts at page 1 for an empty book", () => {
    expect(nextPageFor([])).toEqual({ pageNo: 1, createPage: true });
  });

  it("fills the last page while it has < 10", () => {
    expect(nextPageFor([page(1, 3)])).toEqual({ pageNo: 1, createPage: false });
    expect(nextPageFor([page(1, 9)])).toEqual({ pageNo: 1, createPage: false });
  });

  it("creates the next page when the last is full (the 11th stamp)", () => {
    expect(nextPageFor([page(1, 10)])).toEqual({ pageNo: 2, createPage: true });
  });

  it("never places an 11th stamp on a full page", () => {
    const pages = [page(1, 10), page(2, 10)];
    expect(nextPageFor(pages)).toEqual({ pageNo: 3, createPage: true });
  });
});

describe("formatSerial", () => {
  it("zero-pads to 6 digits", () => {
    expect(formatSerial(184)).toBe("000184");
    expect(formatSerial(1)).toBe("000001");
    expect(formatSerial(999999)).toBe("999999");
  });
  it("guards invalid input", () => {
    expect(formatSerial(-1)).toBe("000000");
    expect(formatSerial(Number.NaN)).toBe("000000");
  });
});

describe("issuanceKey", () => {
  it("is stable per (user, stamp)", () => {
    expect(issuanceKey("u1", "PC-001")).toBe("u1::PC-001");
  });
});

describe("groupIntoPages", () => {
  it("groups by pageNo and orders by issuedAt", () => {
    const stamps: IssuedStamp[] = [
      { id: "a", userId: "u", stampId: "PC-002", issuedAt: "2026-12-02T00:00:00Z", source: "s", planId: null, city: null, serial: "000002", pageNo: 1 },
      { id: "b", userId: "u", stampId: "PC-001", issuedAt: "2026-12-01T00:00:00Z", source: "s", planId: null, city: null, serial: "000001", pageNo: 1 },
    ];
    const pages = groupIntoPages(stamps);
    expect(pages).toHaveLength(1);
    expect(pages[0]!.stampIds).toEqual(["PC-001", "PC-002"]);
  });
});

describe("validatePages", () => {
  it("accepts a valid book", () => {
    const stamps: IssuedStamp[] = Array.from({ length: 12 }, (_, i) => ({
      id: `s${i}`,
      userId: "u",
      stampId: `PC-${String(i + 1).padStart(3, "0")}`,
      issuedAt: new Date(2026, 0, i + 1).toISOString(),
      source: "s",
      planId: null,
      city: null,
      serial: String(i + 1).padStart(6, "0"),
      pageNo: i < 10 ? 1 : 2,
    }));
    expect(validatePages(stamps)).toEqual([]);
  });

  it("flags a page with more than 10", () => {
    const stamps: IssuedStamp[] = Array.from({ length: 11 }, (_, i) => ({
      id: `s${i}`,
      userId: "u",
      stampId: `PC-${String(i + 1).padStart(3, "0")}`,
      issuedAt: new Date(2026, 0, i + 1).toISOString(),
      source: "s",
      planId: null,
      city: null,
      serial: String(i + 1).padStart(6, "0"),
      pageNo: 1,
    }));
    expect(validatePages(stamps).some((p) => p.includes("> 10"))).toBe(true);
  });

  it("flags duplicate stamps", () => {
    const stamps: IssuedStamp[] = [
      { id: "a", userId: "u", stampId: "PC-001", issuedAt: "2026-12-01T00:00:00Z", source: "s", planId: null, city: null, serial: "000001", pageNo: 1 },
      { id: "b", userId: "u", stampId: "PC-001", issuedAt: "2026-12-02T00:00:00Z", source: "s", planId: null, city: null, serial: "000002", pageNo: 1 },
    ];
    expect(validatePages(stamps).some((p) => p.includes("duplicate"))).toBe(true);
  });
});

describe("devIssueStamp — idempotency + page assignment", () => {
  beforeEach(() => devResetIssuedStampStore());

  it("issues once and is idempotent on retry", () => {
    const a = devIssueStamp({ userId: "u1", stampId: "PC-001", issuedAt: "2026-12-01T00:00:00Z", source: "s", planId: null, city: null });
    expect(a.created).toBe(true);
    const b = devIssueStamp({ userId: "u1", stampId: "PC-001", issuedAt: "2026-12-02T00:00:00Z", source: "s", planId: null, city: null });
    expect(b.created).toBe(false);
    expect(b.stamp.id).toBe(a.stamp.id);
    expect(devListIssuedStamps("u1")).toHaveLength(1);
  });

  it("assigns serials monotonically", () => {
    const a = devIssueStamp({ userId: "u1", stampId: "PC-001", issuedAt: "2026-12-01T00:00:00Z", source: "s", planId: null, city: null });
    const b = devIssueStamp({ userId: "u1", stampId: "PC-002", issuedAt: "2026-12-01T00:00:01Z", source: "s", planId: null, city: null });
    expect(a.stamp.serial).toBe("000001");
    expect(b.stamp.serial).toBe("000002");
  });

  it("puts the 11th stamp on a new page, never the 10th page", () => {
    for (let i = 1; i <= 10; i++) {
      devIssueStamp({
        userId: "u1",
        stampId: `PC-${String(i).padStart(3, "0")}`,
        issuedAt: new Date(2026, 0, i).toISOString(),
        source: "s",
        planId: null,
        city: null,
      });
    }
    const pages = pagesForUser("u1");
    expect(pages).toHaveLength(1);
    expect(pages[0]!.stampIds).toHaveLength(10);

    const eleventh = devIssueStamp({
      userId: "u1",
      stampId: "PC-011",
      issuedAt: "2026-01-11T00:00:00Z",
      source: "s",
      planId: null,
      city: null,
    });
    expect(eleventh.stamp.pageNo).toBe(2);
    const after = pagesForUser("u1");
    expect(after).toHaveLength(2);
    expect(after[0]!.stampIds).toHaveLength(10);
    expect(after[1]!.stampIds).toEqual(["PC-011"]);
  });

  it("retry does not create a duplicate empty page", () => {
    for (let i = 1; i <= 10; i++) {
      devIssueStamp({ userId: "u1", stampId: `PC-${String(i).padStart(3, "0")}`, issuedAt: new Date(2026, 0, i).toISOString(), source: "s", planId: null, city: null });
    }
    devIssueStamp({ userId: "u1", stampId: "PC-011", issuedAt: "2026-01-11T00:00:00Z", source: "s", planId: null, city: null });
    // Retry the same stamp — must not add a page.
    devIssueStamp({ userId: "u1", stampId: "PC-011", issuedAt: "2026-01-11T00:00:00Z", source: "s", planId: null, city: null });
    expect(pagesForUser("u1")).toHaveLength(2);
  });

  it("keeps users isolated", () => {
    devIssueStamp({ userId: "u1", stampId: "PC-001", issuedAt: "2026-12-01T00:00:00Z", source: "s", planId: null, city: null });
    devIssueStamp({ userId: "u2", stampId: "PC-001", issuedAt: "2026-12-01T00:00:00Z", source: "s", planId: null, city: null });
    expect(devListIssuedStamps("u1")).toHaveLength(1);
    expect(devListIssuedStamps("u2")).toHaveLength(1);
  });
});
