import { describe, expect, it } from "vitest";
import type { DiscoveryPlan } from "@planchie/core";
import { buildRails, MAX_RAIL_CARDS } from "./discover-rows";

function plan(id: string, world: string | null): DiscoveryPlan {
  return {
    id,
    title: `تجربه ${id}`,
    summary: null,
    world,
    deliveryMode: "onsite",
    priceModel: "free",
    capacity: null,
    seatsTaken: 0,
    startsAt: null,
    endsAt: null,
    venue: { venueName: null, addressBand: null, city: null, lat: null, lng: null },
    live: false,
    demo: true,
    source: "test",
    checkedAt: new Date().toISOString(),
    confidence: 0.4,
    artChoice: null,
  };
}

describe("buildRails", () => {
  it("returns rails only for worlds that have plans, in fixed order", () => {
    const rails = buildRails([plan("a", "طبیعت"), plan("b", "آرامش"), plan("c", "طبیعت")]);
    expect(rails.map((r) => r.world.id)).toEqual(["آرامش", "طبیعت"]);
    expect(rails[1]!.items).toHaveLength(2);
  });

  it("drops plans with no world", () => {
    const rails = buildRails([plan("a", null), plan("b", "فرهنگ")]);
    expect(rails).toHaveLength(1);
    expect(rails[0]!.world.id).toBe("فرهنگ");
  });

  it("truncates to MAX_RAIL_CARDS and flags hasMore", () => {
    const many = Array.from({ length: MAX_RAIL_CARDS + 3 }, (_, i) => plan(`p${i}`, "اجتماعی"));
    const rails = buildRails(many);
    expect(rails).toHaveLength(1);
    expect(rails[0]!.items).toHaveLength(MAX_RAIL_CARDS);
    expect(rails[0]!.total).toBe(MAX_RAIL_CARDS + 3);
    expect(rails[0]!.hasMore).toBe(true);
  });

  it("does not flag hasMore when exactly at the cap", () => {
    const many = Array.from({ length: MAX_RAIL_CARDS }, (_, i) => plan(`p${i}`, "شبانه"));
    const rails = buildRails(many);
    expect(rails[0]!.hasMore).toBe(false);
    expect(rails[0]!.total).toBe(MAX_RAIL_CARDS);
  });
});
