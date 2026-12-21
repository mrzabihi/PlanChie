/**
 * RG02 — «هویت پلن‌چیه؟ در جریان کامل یکسان بماند» (API half).
 *
 * The persisted artwork choice must survive the read-models: a plan's sticker
 * id travels through discovery, the passport experience index, and a memory
 * linked to that plan — so the web layer can resolve the SAME sticker after a
 * re-login without ever shipping the sticker index to the browser.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { devCreatePlan, devResetPlanStore, devUpdatePlan } from "../plan/dev-store";
import { devResetMagazineStore } from "../magazine/dev-store";
import { createMemory, listMyMemories } from "../magazine/memory.usecase";
import { devEarnStamp, devResetPassportStore } from "../passport/dev-store";
import { listPassportExperiences } from "../passport/experiences.usecase";
import { collectDiscoveryPlans } from "./source";

const NOW = Date.UTC(2026, 11, 7, 10, 0, 0);
const USER = "00000000-0000-4000-8000-0000000000aa";
const STICKER = { kind: "sticker", id: 1, version: "v1" } as const;

function seedPlan(over: { artChoice?: typeof STICKER | null; title?: string } = {}) {
  const p = devCreatePlan({
    hostId: USER,
    title: over.title ?? "پلن با استیکر",
    description: "توضیح",
    world: "فرهنگ",
    deliveryMode: "onsite",
    visibility: "public",
    priceModel: "free",
    joinPolicy: "open",
    hostModel: "individual",
    status: "published",
    capacity: 10,
    timing: "moment",
    endsAt: new Date(NOW - 3_600_000).toISOString(),
    artChoice: over.artChoice === undefined ? STICKER : over.artChoice,
  });
  devUpdatePlan(p.id, { publishedAt: new Date(NOW - 7_200_000).toISOString() });
  return p;
}

describe("RG02 — artwork choice survives the read-models", () => {
  beforeEach(() => {
    process.env.NODE_ENV = "test";
    process.env.AUTH_DEV_MODE = "1";
    devResetPlanStore();
    devResetMagazineStore();
    devResetPassportStore();
  });

  afterEach(() => {
    delete process.env.AUTH_DEV_MODE;
    devResetPlanStore();
    devResetMagazineStore();
    devResetPassportStore();
  });

  it("discovery carries the persisted sticker id (not the whole choice object)", () => {
    const p = seedPlan();
    const result = collectDiscoveryPlans({}, NOW);
    const found = result.items.find((i) => i.id === p.id);
    expect(found).toBeDefined();
    expect(found?.artChoice).toEqual({ kind: "sticker", id: 1 });
  });

  it("a plan with no explicit art choice yields artChoice: null (auto fallback)", () => {
    const p = seedPlan({ artChoice: null });
    const found = collectDiscoveryPlans({}, NOW).items.find((i) => i.id === p.id);
    expect(found?.artChoice).toBeNull();
  });

  it("passport experience index carries the plan's sticker id", async () => {
    const p = seedPlan();
    devEarnStamp({
      userId: USER,
      planId: p.id,
      world: "فرهنگ",
      earnedAt: new Date(NOW - 3_600_000).toISOString(),
    });
    const page = await listPassportExperiences(USER);
    const row = page.items.find((i) => i.planId === p.id);
    expect(row).toBeDefined();
    expect(row?.artChoice).toEqual({ kind: "sticker", id: 1 });
  });

  it("a memory linked to a plan carries that plan's sticker id in the owner view", async () => {
    const p = seedPlan();
    const m = await createMemory(
      { title: "خاطره", body: "متن", planId: p.id },
      { userId: USER, permissions: [] },
    );
    const mine = await listMyMemories(USER);
    const row = mine.find((x) => x.id === m.id);
    expect(row).toBeDefined();
    expect(row?.artChoice).toEqual({ kind: "sticker", id: 1 });
  });

  it("a memory with no linked plan has artChoice: null", async () => {
    const m = await createMemory(
      { title: "خاطره", body: "متن" },
      { userId: USER, permissions: [] },
    );
    const mine = await listMyMemories(USER);
    expect(mine.find((x) => x.id === m.id)?.artChoice).toBeNull();
  });
});
