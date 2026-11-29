import { describe, expect, it } from "vitest";
import { Plan, type PlanProps } from "./plan.entity";

function makePlan(overrides: Partial<PlanProps> = {}): Plan {
  return Plan.fromPersistence({
    id: "00000000-0000-4000-8000-000000000001",
    hostId: "00000000-0000-4000-8000-000000000002",
    title: "test",
    description: null,
    world: "آرامش",
    tags: [],
    deliveryMode: "onsite",
    visibility: "public",
    priceModel: "free",
    joinPolicy: "open",
    hostModel: "individual",
    status: "draft",
    capacity: 10,
    seatsTaken: 0,
    timezone: "Asia/Tehran",
    startsAt: null,
    endsAt: null,
    showParticipants: false,
    ...overrides,
  });
}

describe("Plan invariants", () => {
  it("is not full when seats < capacity", () => {
    expect(makePlan({ capacity: 10, seatsTaken: 9 }).isFull()).toBe(false);
  });

  it("is full when seats == capacity", () => {
    expect(makePlan({ capacity: 10, seatsTaken: 10 }).isFull()).toBe(true);
  });

  it("unlimited plans (capacity null) are never full", () => {
    const p = makePlan({ capacity: null, seatsTaken: 9999 });
    expect(p.isUnlimited()).toBe(true);
    expect(p.isFull()).toBe(false);
  });

  it("only public + published is discoverable", () => {
    expect(makePlan({ visibility: "public", status: "published" }).isDiscoverable()).toBe(true);
    expect(makePlan({ visibility: "private", status: "published" }).isDiscoverable()).toBe(false);
    expect(makePlan({ visibility: "public", status: "draft" }).isDiscoverable()).toBe(false);
  });

  it("private plans can publish directly (D11)", () => {
    expect(makePlan({ visibility: "private" }).canPublishDirectly()).toBe(true);
    expect(makePlan({ visibility: "public" }).canPublishDirectly()).toBe(false);
  });
});
