import { describe, it, expect } from "vitest";
import { surpriseMe, surpriseSeed } from "./surprise";
import type { DiscoveryPlan } from "./types";

const HOUR = 3_600_000;
const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 7, 10, 0, 0); // 10:00 UTC on a fixed date

function mkPlan(p: Partial<Omit<DiscoveryPlan, "id">> & { id: string }): DiscoveryPlan {
  const { id, ...rest } = p;
  return {
    id,
    title: id,
    summary: "خلاصه",
    world: "آرامش",
    priceModel: "free",
    deliveryMode: "onsite",
    startsAt: new Date(NOW + HOUR).toISOString(),
    endsAt: null,
    venue: { venueName: null, addressBand: null, city: null, lat: 35.6892, lng: 51.389 },
    capacity: null,
    seatsTaken: 0,
    live: false,
    demo: true,
    source: "planchie-demo",
    confidence: 0.3,
    artChoice: null,
    checkedAt: new Date(NOW).toISOString(),
    ...rest,
  };
}

describe("surpriseMe", () => {
  it("returns null on an empty pool", () => {
    expect(surpriseMe([], {}, NOW)).toEqual({ plan: null, reason_fa: null });
  });

  it("prefers a live plan first", () => {
    const soon = mkPlan({ id: "soon" });
    const live = mkPlan({ id: "live", live: true });
    const r = surpriseMe([soon, live], {}, NOW);
    expect(r.plan?.id).toBe("live");
    expect(r.reason_fa).toContain("حالا در جریان");
  });

  it("never violates a world hard filter", () => {
    const calm = mkPlan({ id: "calm", world: "آرامش" });
    const adventure = mkPlan({ id: "adventure", world: "ماجراجویی" });
    const r = surpriseMe([calm, adventure], { world: "آرامش" }, NOW, 0);
    expect(r.plan?.id).toBe("calm");
    expect(r.plan?.world).toBe("آرامش");
  });

  it("never returns the obvious #1 when alternatives exist", () => {
    const a = mkPlan({ id: "a", startsAt: new Date(NOW + HOUR).toISOString() });
    const b = mkPlan({ id: "b", startsAt: new Date(NOW + 2 * HOUR).toISOString() });
    const c = mkPlan({ id: "c", startsAt: new Date(NOW + 3 * HOUR).toISOString() });
    // rank = soonest first: a, b, c. Surprise must skip "a".
    const r = surpriseMe([c, b, a], {}, NOW, 0);
    expect(r.plan?.id).not.toBe("a");
    expect(["b", "c"]).toContain(r.plan?.id);
  });

  it("respects hard filters (never violates them)", () => {
    const freeOnsite = mkPlan({ id: "free", priceModel: "free", deliveryMode: "onsite" });
    const paidOnline = mkPlan({ id: "paid", priceModel: "paid", deliveryMode: "online" });
    const r = surpriseMe([freeOnsite, paidOnline], { price: "paid", deliveryMode: "online" }, NOW, 0);
    expect(r.plan?.id).toBe("paid");
  });

  it("biases toward an interested world (soft, explainable)", () => {
    const a = mkPlan({ id: "a", world: "آرامش", startsAt: new Date(NOW + HOUR).toISOString() });
    const b = mkPlan({ id: "b", world: "طبیعت", startsAt: new Date(NOW + 2 * HOUR).toISOString() });
    const c = mkPlan({ id: "c", world: "فرهنگ", startsAt: new Date(NOW + 3 * HOUR).toISOString() });
    const d = mkPlan({ id: "d", world: "طبیعت", startsAt: new Date(NOW + 4 * HOUR).toISOString() });
    // rank: a, b, c, d → shortlist = b, c, d → liked = b, d
    const r = surpriseMe([d, c, b, a], { interests: ["طبیعت"] }, NOW, 0);
    expect(["b", "d"]).toContain(r.plan?.id);
    expect(r.plan?.world).toBe("طبیعت");
    expect(r.reason_fa).toContain("علاقه داری");
  });

  it("falls back to normal rotation when no shortlist plan matches interests", () => {
    const a = mkPlan({ id: "a", world: "آرامش", startsAt: new Date(NOW + HOUR).toISOString() });
    const b = mkPlan({ id: "b", world: "فرهنگ", startsAt: new Date(NOW + 2 * HOUR).toISOString() });
    const r = surpriseMe([b, a], { interests: ["طبیعت"] }, NOW, 0);
    expect(r.plan?.id).toBe("b");
    expect(r.reason_fa).toContain("اولین انتخاب درست نیست");
  });

  it("never lets interests override a hard world filter", () => {
    const calm = mkPlan({ id: "calm", world: "آرامش" });
    const nature = mkPlan({ id: "nature", world: "طبیعت" });
    // hard filter آرامش removes nature from the pool entirely
    const r = surpriseMe([nature, calm], { world: "آرامش", interests: ["طبیعت"] }, NOW, 0);
    expect(r.plan?.id).toBe("calm");
    expect(r.plan?.world).toBe("آرامش");
  });

  it("is deterministic for a fixed seed", () => {
    const plans = [1, 2, 3, 4, 5].map((i) =>
      mkPlan({ id: `p${i}`, startsAt: new Date(NOW + i * HOUR).toISOString() }),
    );
    const a = surpriseMe(plans, {}, NOW, 7);
    const b = surpriseMe(plans, {}, NOW, 7);
    expect(a.plan?.id).toBe(b.plan?.id);
  });
});

describe("surpriseSeed", () => {
  it("is stable within a day, changes across days, world-sensitive", () => {
    const t0 = NOW;
    const t1 = NOW + HOUR;
    expect(surpriseSeed(t0, {})).toBe(surpriseSeed(t1, {}));
    expect(surpriseSeed(t0, {})).not.toBe(surpriseSeed(t0 + DAY, {}));
    expect(surpriseSeed(t0, { world: "آرامش" })).not.toBe(surpriseSeed(t0, { world: "طبیعت" }));
  });
});
