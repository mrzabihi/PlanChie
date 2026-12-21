import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  ALL_SCOPE_PER_TYPE,
  decodeSearchCursor,
  encodeSearchCursor,
  parseSearchQuery,
  parseSearchScope,
  searchTyped,
} from "./typed-search";
import { devCreateChannel, devResetChannels } from "../channel/dev-store";

const NOW = Date.UTC(2026, 11, 7, 10, 0, 0);
const prevDev = process.env.AUTH_DEV_MODE;

beforeAll(() => {
  process.env.AUTH_DEV_MODE = "1";
});
afterAll(() => {
  if (prevDev === undefined) delete process.env.AUTH_DEV_MODE;
  else process.env.AUTH_DEV_MODE = prevDev;
});
beforeEach(() => {
  devResetChannels();
});

function seedChannel(name: string, handle: string, visibility: "public" | "private" | "secret" = "public") {
  return devCreateChannel({
    ownerId: "owner-1",
    handle,
    name,
    description: null,
    visibility,
    joinPolicy: "open",
    artChoice: null,
  });
}

describe("SR04 — query parsing", () => {
  it("@ selects channels, # selects topics, plain is all", () => {
    expect(parseSearchQuery("@کتاب")).toEqual({ term: "کتاب", scope: "channel", explicit: true });
    expect(parseSearchQuery("#فرهنگ")).toEqual({ term: "فرهنگ", scope: "topic", explicit: true });
    expect(parseSearchQuery("کتاب")).toEqual({ term: "کتاب", scope: "all", explicit: false });
  });

  it("scope param is whitelisted", () => {
    expect(parseSearchScope("plan")).toBe("plan");
    expect(parseSearchScope("channel")).toBe("channel");
    expect(parseSearchScope("topic")).toBe("topic");
    expect(parseSearchScope("all")).toBe("all");
    expect(parseSearchScope("bogus")).toBeNull();
    expect(parseSearchScope(null)).toBeNull();
  });
});

describe("SR04 — typed groups and independent counts", () => {
  it("a same-name plan, channel and topic land in three separate groups", () => {
    seedChannel("کتاب", "ketab");
    const res = searchTyped({ query: "کتاب", now: NOW });
    expect(res.scope).toBe("all");
    expect(res.groups.channel.count).toBe(1);
    expect(res.groups.channel.items[0]?.title).toBe("کتاب");
    expect(res.groups.channel.items[0]?.href).toBe("/groups/ketab");
    // The demo book-club plan is a plan result, not a channel result.
    expect(res.groups.plan.count).toBeGreaterThan(0);
    expect(res.groups.plan.items.every((i) => i.type === "plan")).toBe(true);
  });

  it("«همه» caps each type at three items but keeps the full count", () => {
    for (let i = 0; i < 5; i++) seedChannel(`کتاب ${i}`, `ketab-${i}`);
    const res = searchTyped({ query: "کتاب", now: NOW });
    expect(res.groups.channel.count).toBe(5);
    expect(res.groups.channel.items.length).toBe(ALL_SCOPE_PER_TYPE);
    expect(res.groups.channel.nextCursor).not.toBeNull();
  });

  it("a specific scope returns that type's page and keeps other counts", () => {
    for (let i = 0; i < 5; i++) seedChannel(`کتاب ${i}`, `ketab-${i}`);
    const res = searchTyped({ query: "کتاب", scope: "channel", now: NOW });
    expect(res.scope).toBe("channel");
    expect(res.groups.channel.items.length).toBe(5);
    expect(res.groups.channel.nextCursor).toBeNull();
    // Other types still report their independent count, with no items.
    expect(res.groups.plan.count).toBeGreaterThan(0);
    expect(res.groups.plan.items).toEqual([]);
  });

  it("@ and # override the explicit scope", () => {
    seedChannel("کتاب", "ketab");
    const at = searchTyped({ query: "@کتاب", scope: "plan", now: NOW });
    expect(at.scope).toBe("channel");
    expect(at.groups.channel.count).toBe(1);
    expect(at.groups.plan.items).toEqual([]);

    const hash = searchTyped({ query: "#فرهنگ", now: NOW });
    expect(hash.scope).toBe("topic");
    expect(hash.groups.topic.items[0]?.href).toBe("/discover?world=%D9%81%D8%B1%D9%87%D9%86%DA%AF");
  });

  it("private and secret channels never appear in results or counts", () => {
    seedChannel("کتاب عمومی", "ketab-public", "public");
    seedChannel("کتاب خصوصی", "ketab-private", "private");
    seedChannel("کتاب سری", "ketab-secret", "secret");
    const res = searchTyped({ query: "کتاب", scope: "channel", now: NOW });
    expect(res.groups.channel.count).toBe(1);
    expect(res.groups.channel.items.map((i) => i.title)).toEqual(["کتاب عمومی"]);
  });

  it("an empty query returns empty groups and no suggestion", () => {
    const res = searchTyped({ query: "   ", now: NOW });
    expect(res.groups.plan.count).toBe(0);
    expect(res.groups.channel.count).toBe(0);
    expect(res.groups.topic.count).toBe(0);
    expect(res.suggestion).toBeNull();
  });
});

describe("SR04 — independent cursors", () => {
  it("a cursor continues only its own type and query", () => {
    for (let i = 0; i < 5; i++) seedChannel(`کتاب ${i}`, `ketab-${i}`);
    const first = searchTyped({ query: "کتاب", scope: "channel", limit: 2, now: NOW });
    expect(first.groups.channel.items.length).toBe(2);
    const cursor = first.groups.channel.nextCursor;
    expect(cursor).not.toBeNull();

    const second = searchTyped({ query: "کتاب", scope: "channel", limit: 2, cursor, now: NOW });
    expect(second.groups.channel.items.length).toBe(2);
    // No overlap between pages.
    const ids1 = first.groups.channel.items.map((i) => i.id);
    const ids2 = second.groups.channel.items.map((i) => i.id);
    expect(ids2.some((id) => ids1.includes(id))).toBe(false);
  });

  it("a cursor is rejected for another type or another query", () => {
    const cursor = encodeSearchCursor("channel", "کتاب", 2);
    expect(decodeSearchCursor(cursor, "channel", "کتاب")).toBe(2);
    expect(decodeSearchCursor(cursor, "plan", "کتاب")).toBeNull();
    expect(decodeSearchCursor(cursor, "channel", "سینما")).toBeNull();
    expect(decodeSearchCursor("tampered.cursor", "channel", "کتاب")).toBeNull();
  });

  it("a tampered cursor falls back to the first page", () => {
    for (let i = 0; i < 5; i++) seedChannel(`کتاب ${i}`, `ketab-${i}`);
    const res = searchTyped({
      query: "کتاب",
      scope: "channel",
      limit: 2,
      cursor: "not-a-real-cursor",
      now: NOW,
    });
    expect(res.groups.channel.items.length).toBe(2);
  });
});
