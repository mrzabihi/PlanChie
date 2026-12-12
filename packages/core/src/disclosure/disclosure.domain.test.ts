import { describe, it, expect } from "vitest";
import { DisclosurePolicy } from "./disclosure.entity";
import {
  isRevealed,
  visibleAt,
  sanitizeRules,
  isDisclosureField,
  isRevealRule,
  type DisclosureContext,
} from "./disclosure.domain";

const startsAt = new Date("2026-12-06T20:00:00+03:30");
const now = new Date("2026-12-06T18:00:00+03:30");

function policy(rules: DisclosurePolicy["rules"], beforeStartDeltaHours = 24) {
  return DisclosurePolicy.fromPersistence({
    id: "dp1",
    name: "test",
    rules,
    beforeStartDeltaHours,
  });
}

function ctx(overrides: Partial<DisclosureContext> = {}): DisclosureContext {
  return { now, startsAt, admission: "none", paid: false, ...overrides };
}

describe("resolveRule / default immediate", () => {
  it("unspecified fields are immediately visible", () => {
    expect(policy({}).resolveRule("title")).toBe("immediate");
    expect(isRevealed(policy({}), "title", ctx())).toBe(true);
  });
});

describe("before_start", () => {
  it("reveals when within delta of start", () => {
    const p = policy({ exact_address: "before_start" }, 24);
    // now is 2h before start → within 24h → revealed
    expect(isRevealed(p, "exact_address", ctx())).toBe(true);
  });

  it("hides when more than delta before start", () => {
    const p = policy({ exact_address: "before_start" }, 1); // 1h
    // now is 2h before start → outside 1h → hidden
    expect(isRevealed(p, "exact_address", ctx())).toBe(false);
  });

  it("never reveals when no start time", () => {
    const p = policy({ exact_address: "before_start" }, 24);
    expect(isRevealed(p, "exact_address", ctx({ startsAt: null }))).toBe(false);
    expect(visibleAt(p, "exact_address", ctx({ startsAt: null }))).toBeNull();
  });

  it("visibleAt returns start minus delta", () => {
    const p = policy({ exact_time: "before_start" }, 24);
    expect(visibleAt(p, "exact_time", ctx())!.getTime()).toBe(
      startsAt.getTime() - 24 * 60 * 60 * 1000,
    );
  });
});

describe("after_approval", () => {
  it("reveals only to approved/attended", () => {
    const p = policy({ meeting_link: "after_approval" });
    expect(isRevealed(p, "meeting_link", ctx({ admission: "approved" }))).toBe(true);
    expect(isRevealed(p, "meeting_link", ctx({ admission: "attended" }))).toBe(true);
    expect(isRevealed(p, "meeting_link", ctx({ admission: "pending" }))).toBe(false);
    expect(isRevealed(p, "meeting_link", ctx({ admission: "none" }))).toBe(false);
    expect(isRevealed(p, "meeting_link", ctx({ admission: "rejected" }))).toBe(false);
  });
});

describe("after_payment", () => {
  it("reveals only when paid", () => {
    const p = policy({ qr: "after_payment" });
    expect(isRevealed(p, "qr", ctx({ paid: true }))).toBe(true);
    expect(isRevealed(p, "qr", ctx({ paid: false }))).toBe(false);
  });

  it("payment does not reveal an after_approval field", () => {
    const p = policy({ meeting_link: "after_approval" });
    expect(isRevealed(p, "meeting_link", ctx({ paid: true, admission: "none" }))).toBe(false);
  });
});

describe("sanitizeRules", () => {
  it("drops unknown fields and unknown rules", () => {
    expect(
      sanitizeRules({
        title: "immediate",
        exact_address: "after_approval",
        bogus: "immediate",
        cover: "bogus_rule",
        nope: 123,
      }),
    ).toEqual({ title: "immediate", exact_address: "after_approval" });
  });

  it("returns empty for non-object input", () => {
    expect(sanitizeRules(null)).toEqual({});
    expect(sanitizeRules("x")).toEqual({});
    expect(sanitizeRules(42)).toEqual({});
  });
});

describe("guards", () => {
  it("recognizes valid fields/rules", () => {
    expect(isDisclosureField("title")).toBe(true);
    expect(isDisclosureField("bogus")).toBe(false);
    expect(isRevealRule("before_start")).toBe(true);
    expect(isRevealRule("bogus")).toBe(false);
  });
});
