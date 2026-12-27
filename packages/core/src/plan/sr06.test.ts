import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { devCreatePlan, devGetPlan, devListPublishedPublic, devResetPlanStore, devUpdatePlan } from "./dev-store";
import { setPlanVisibility } from "./set-visibility.usecase";
import { collectDiscoveryContentSnapshot, collectDiscoveryPlans, collectSurprise } from "../discovery/source";
import { searchTyped } from "../search/typed-search";

/**
 * SR06 — «خصوصی شدن فوری را ببینم».
 *
 * Given a stale index and a warm cache, when the host makes a published plan
 * private and a foreign account searches, then title, image, snippet, count,
 * facet, spell correction and suggestion must not leak, and detail access is
 * denied.
 *
 * The search/discovery read path is live (no cache, no pre-built index): every
 * read recomputes from the store and filters on visibility at read time. These
 * tests pin that the flip takes effect on the very next read.
 */

const NOW = Date.UTC(2026, 11, 7, 10, 0, 0);
const HOST = "00000000-0000-4000-8000-0000000000aa";
const FOREIGN = "00000000-0000-4000-8000-0000000000bb";
const TITLE = "ققنوس‌بازی مخفی";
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
});

function seedPublishedPublic() {
  const p = devCreatePlan({
    hostId: HOST,
    title: TITLE,
    description: "توضیح محرمانهٔ پلن",
    world: "آرامش",
    deliveryMode: "onsite",
    visibility: "public",
    priceModel: "free",
    joinPolicy: "open",
    hostModel: "individual",
    scope: "group",
    status: "published",
    capacity: 20,
    startsAt: new Date(NOW + 2 * 3600_000).toISOString(),
  });
  // A published plan always carries published_at (plan_published_at_chk).
  devUpdatePlan(p.id, { publishedAt: new Date(NOW).toISOString() });
  return p.id;
}

describe("SR06 — immediate privacy flip", () => {
  it("a public published plan is discoverable and searchable before the flip", () => {
    const id = seedPublishedPublic();
    expect(devListPublishedPublic().some((p) => p.id === id)).toBe(true);
    expect(collectDiscoveryPlans({ q: TITLE }, NOW).items.some((p) => p.id === id)).toBe(true);
    const res = searchTyped({ query: TITLE, now: NOW });
    expect(res.groups.plan.count).toBe(1);
    expect(res.groups.plan.items[0]?.id).toBe(id);
  });

  it("after the flip the plan leaves discovery, counts, snapshot, surprise and search", async () => {
    const id = seedPublishedPublic();
    const before = collectDiscoveryPlans({ q: TITLE }, NOW);
    expect(before.items.length).toBe(1);
    expect(before.counts.now + before.counts.tonight + before.counts.week + before.counts.soon).toBe(1);
    const snapBefore = collectDiscoveryContentSnapshot(NOW);
    expect(snapBefore.items.some((p) => p.id === id)).toBe(true);
    const worldBefore = snapBefore.byWorld["آرامش"] ?? 0;

    const result = await setPlanVisibility(id, "private", { userId: HOST });
    expect(result).toEqual({ id, visibility: "private" });

    // 1. published-public seam
    expect(devListPublishedPublic().some((p) => p.id === id)).toBe(false);

    // 2. discovery read + counts (no stale index, no warm cache)
    const after = collectDiscoveryPlans({ q: TITLE }, NOW);
    expect(after.items).toEqual([]);
    expect(after.counts).toEqual({ now: 0, tonight: 0, week: 0, soon: 0, weekend: 0 });

    // 3. content snapshot (facets by world/delivery/price)
    const snap = collectDiscoveryContentSnapshot(NOW);
    expect(snap.items.some((p) => p.id === id)).toBe(false);
    expect(snap.byWorld["آرامش"] ?? 0).toBe(worldBefore - 1);

    // 4. surprise pick
    const surprise = collectSurprise({ q: TITLE }, NOW);
    expect(surprise.plan).toBeNull();

    // 5. typed search: no title, no snippet, no count, no suggestion
    const res = searchTyped({ query: TITLE, now: NOW });
    expect(res.groups.plan.count).toBe(0);
    expect(res.groups.plan.items).toEqual([]);
    expect(res.groups.plan.nextCursor).toBeNull();
    expect(res.suggestion).toBeNull();
    const allTitles = [
      ...res.groups.plan.items,
      ...res.groups.channel.items,
      ...res.groups.topic.items,
    ].map((i) => i.title);
    expect(allTitles).not.toContain(TITLE);

    // 6. a typo query must not spell-correct to the hidden title
    const typo = searchTyped({ query: "ققنوس‌بازی مخف", now: NOW });
    expect(typo.groups.plan.count).toBe(0);
    expect(typo.suggestion ?? "").not.toContain(TITLE);
  });

  it("keeps status and published_at intact (plan_published_at_chk)", async () => {
    const id = seedPublishedPublic();
    const before = devGetPlan(id);
    await setPlanVisibility(id, "private", { userId: HOST });
    const after = devGetPlan(id);
    expect(after?.status).toBe("published");
    expect(after?.publishedAt).toBe(before?.publishedAt);
    expect(after?.visibility).toBe("private");
  });

  it("a foreign account cannot flip visibility and cannot read the private plan", async () => {
    const id = seedPublishedPublic();
    await expect(setPlanVisibility(id, "private", { userId: FOREIGN })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    // The host flips it; the foreign account's detail gate denies access.
    await setPlanVisibility(id, "private", { userId: HOST });
    const plan = devGetPlan(id);
    const isHost = plan?.hostId === FOREIGN;
    const isPublicPublished = plan?.visibility === "public" && plan?.status === "published";
    expect(isHost).toBe(false);
    expect(isPublicPublished).toBe(false);
    // The host still sees their own plan.
    expect(plan?.hostId).toBe(HOST);
  });

  it("an admin may flip visibility; a draft is rejected with a conflict", async () => {
    const id = seedPublishedPublic();
    await expect(
      setPlanVisibility(id, "private", { userId: "admin-1", role: "admin" }),
    ).resolves.toEqual({ id, visibility: "private" });

    const draft = devCreatePlan({
      hostId: HOST,
      title: "پیش‌نویس",
      description: null,
      world: null,
      deliveryMode: "onsite",
      visibility: "public",
      priceModel: "free",
      joinPolicy: "open",
      hostModel: "individual",
      scope: "group",
      status: "draft",
      capacity: null,
    });
    await expect(setPlanVisibility(draft.id, "private", { userId: HOST })).rejects.toMatchObject({
      code: "CONFLICT",
    });
  });

  it("flipping back to public restores discoverability on the next read", async () => {
    const id = seedPublishedPublic();
    await setPlanVisibility(id, "private", { userId: HOST });
    expect(collectDiscoveryPlans({ q: TITLE }, NOW).items).toEqual([]);
    await setPlanVisibility(id, "public", { userId: HOST });
    expect(collectDiscoveryPlans({ q: TITLE }, NOW).items.some((p) => p.id === id)).toBe(true);
    expect(searchTyped({ query: TITLE, now: NOW }).groups.plan.count).toBe(1);
  });
});
