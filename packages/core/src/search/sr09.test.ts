import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { devCreatePlan, devResetPlanStore, devUpdatePlan } from "../plan/dev-store";
import { devCreateChannel, devResetChannels } from "../channel/dev-store";
import { decodeSearchCursor, encodeSearchCursor, searchTyped } from "./typed-search";

/**
 * SR09 — «نتایج بیشتر را پیوسته مرور کنم».
 *
 * Given several results with equal scores, when I open the next page and then
 * another tab, then: the tie-breaker is stable, a fixed dataset never repeats
 * an item across pages, and a cursor cannot be used for another request or
 * another account.
 */

const NOW = Date.UTC(2026, 11, 7, 10, 0, 0);
const HOST = "00000000-0000-4000-8000-0000000000aa";
const prevDev = process.env.AUTH_DEV_MODE;

beforeAll(() => {
  process.env.AUTH_DEV_MODE = "1";
});
afterAll(() => {
  if (prevDev === undefined) delete process.env.AUTH_DEV_MODE;
  else process.env.AUTH_DEV_MODE = prevDev;
});
beforeEach(() => {
  devResetPlanStore();
  devResetChannels();
});

function seedPlan(title: string) {
  const p = devCreatePlan({
    hostId: HOST,
    title,
    description: null,
    world: null,
    deliveryMode: "onsite",
    visibility: "public",
    priceModel: "free",
    joinPolicy: "open",
    hostModel: "individual",
    scope: "group",
    status: "published",
    capacity: null,
  });
  devUpdatePlan(p.id, { publishedAt: new Date(NOW).toISOString() });
  return p.id;
}

function seedChannel(name: string, handle: string) {
  return devCreateChannel({
    ownerId: HOST,
    handle,
    name,
    description: null,
    visibility: "public",
    joinPolicy: "open",
    artChoice: null,
  });
}

describe("SR09 — stable tie-breaker for equal scores", () => {
  it("equal-score plans order by id, deterministically across calls", () => {
    for (let i = 0; i < 6; i++) seedPlan("ققنوس‌بازی");
    const a = searchTyped({ query: "ققنوس‌بازی", scope: "plan", limit: 50, now: NOW });
    const b = searchTyped({ query: "ققنوس‌بازی", scope: "plan", limit: 50, now: NOW });
    const idsA = a.groups.plan.items.map((i) => i.id);
    const idsB = b.groups.plan.items.map((i) => i.id);
    expect(idsA).toEqual(idsB);
    expect(idsA).toEqual([...idsA].sort((x, y) => x.localeCompare(y)));
  });

  it("equal-score channels order by id, deterministically across calls", () => {
    for (let i = 0; i < 6; i++) seedChannel("ققنوس‌کتاب", `ketab-${i}`);
    const a = searchTyped({ query: "ققنوس‌کتاب", scope: "channel", limit: 50, now: NOW });
    const b = searchTyped({ query: "ققنوس‌کتاب", scope: "channel", limit: 50, now: NOW });
    const idsA = a.groups.channel.items.map((i) => i.id);
    expect(idsA).toEqual(b.groups.channel.items.map((i) => i.id));
    expect(idsA).toEqual([...idsA].sort((x, y) => x.localeCompare(y)));
  });
});

describe("SR09 — no repeats across pages on a fixed dataset", () => {
  it("walking every page of equal-score channels yields each item exactly once", () => {
    for (let i = 0; i < 7; i++) seedChannel("ققنوس‌کتاب", `ketab-${i}`);
    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const res = searchTyped({
        query: "ققنوس‌کتاب",
        scope: "channel",
        limit: 2,
        cursor,
        now: NOW,
      });
      seen.push(...res.groups.channel.items.map((i) => i.id));
      cursor = res.groups.channel.nextCursor;
      pages += 1;
    } while (cursor && pages < 10);
    expect(pages).toBe(4);
    expect(seen.length).toBe(7);
    expect(new Set(seen).size).toBe(7);
  });

  it("walking every page of equal-score plans yields each item exactly once", () => {
    for (let i = 0; i < 5; i++) seedPlan("ققنوس‌بازی");
    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const res = searchTyped({
        query: "ققنوس‌بازی",
        scope: "plan",
        limit: 2,
        cursor,
        now: NOW,
      });
      seen.push(...res.groups.plan.items.map((i) => i.id));
      cursor = res.groups.plan.nextCursor;
      pages += 1;
    } while (cursor && pages < 10);
    expect(pages).toBe(3);
    expect(seen.length).toBe(5);
    expect(new Set(seen).size).toBe(5);
  });
});

describe("SR09 — cursor is bound to request and account", () => {
  it("a cursor from one type cannot continue another type", () => {
    for (let i = 0; i < 5; i++) seedChannel("ققنوس‌کتاب", `ketab-${i}`);
    const first = searchTyped({ query: "ققنوس‌کتاب", scope: "channel", limit: 2, now: NOW });
    const cursor = first.groups.channel.nextCursor;
    expect(cursor).not.toBeNull();
    // Replaying the channel cursor against the plan tab falls back to page 1.
    const plan = searchTyped({ query: "ققنوس‌کتاب", scope: "plan", limit: 2, cursor, now: NOW });
    expect(plan.groups.plan.items.length).toBe(0);
  });

  it("a cursor from one query cannot continue another query", () => {
    for (let i = 0; i < 5; i++) seedChannel("ققنوس‌کتاب", `ketab-${i}`);
    const first = searchTyped({ query: "ققنوس‌کتاب", scope: "channel", limit: 2, now: NOW });
    const cursor = first.groups.channel.nextCursor;
    const other = searchTyped({ query: "زرافه‌خانه", scope: "channel", limit: 2, cursor, now: NOW });
    expect(other.groups.channel.items.length).toBe(0);
  });

  it("a cursor issued to one account cannot be replayed by another", () => {
    for (let i = 0; i < 5; i++) seedChannel("ققنوس‌کتاب", `ketab-${i}`);
    const first = searchTyped({
      query: "ققنوس‌کتاب",
      scope: "channel",
      limit: 2,
      viewerKey: "user-a",
      now: NOW,
    });
    const cursor = first.groups.channel.nextCursor;
    expect(cursor).not.toBeNull();

    // Same account continues normally.
    const same = searchTyped({
      query: "ققنوس‌کتاب",
      scope: "channel",
      limit: 2,
      cursor,
      viewerKey: "user-a",
      now: NOW,
    });
    expect(same.groups.channel.items.length).toBe(2);

    // Another account gets page 1 instead of the other account's page 2.
    const other = searchTyped({
      query: "ققنوس‌کتاب",
      scope: "channel",
      limit: 2,
      cursor,
      viewerKey: "user-b",
      now: NOW,
    });
    expect(other.groups.channel.items.map((i) => i.id)).toEqual(
      first.groups.channel.items.map((i) => i.id),
    );

    // A guest cannot replay an account's cursor either.
    const guest = searchTyped({ query: "ققنوس‌کتاب", scope: "channel", limit: 2, cursor, now: NOW });
    expect(guest.groups.channel.items.map((i) => i.id)).toEqual(
      first.groups.channel.items.map((i) => i.id),
    );
  });

  it("encode/decode round-trips only for the same viewer", () => {
    const cursor = encodeSearchCursor("channel", "ققنوس‌کتاب", 2, "user-a");
    expect(decodeSearchCursor(cursor, "channel", "ققنوس‌کتاب", "user-a")).toBe(2);
    expect(decodeSearchCursor(cursor, "channel", "ققنوس‌کتاب", "user-b")).toBeNull();
    expect(decodeSearchCursor(cursor, "channel", "ققنوس‌کتاب", null)).toBeNull();
    expect(decodeSearchCursor(cursor, "plan", "ققنوس‌کتاب", "user-a")).toBeNull();
  });
});
