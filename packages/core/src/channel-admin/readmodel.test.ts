import { describe, it, expect } from "vitest";
import { Channel } from "../channel/channel.entity";
import { Occurrence, type OccurrenceProps } from "../occurrence/occurrence.entity";
import { Order, type OrderProps } from "../order/order.entity";
import { Ticket } from "../check-in/check-in.entity";
import { computeChannelAdminSnapshot, channelAdminToCsv, type ChannelPlanLite } from "./readmodel";
import type { JoinRequestLite } from "../operations/readmodel";

const NOW = new Date("2026-12-06T18:00:00.000Z");

function channel(id: string, name: string, handle: string): Channel {
  return Channel.fromPersistence({ id, ownerId: "u1", handle, name, visibility: "public", joinPolicy: "open" });
}

function occ(over: Partial<OccurrenceProps> = {}): Occurrence {
  return Occurrence.fromPersistence({ id: "o1", planId: "p1", status: "scheduled", timezone: "Asia/Tehran", startsAt: null, endsAt: null, capacity: null, seatsTaken: 0, ...over });
}

function order(over: Partial<OrderProps> = {}): Order {
  return Order.fromPersistence({ id: "ord1", occurrenceId: null, status: "paid", amount: 0, holdExpiresAt: null, ...over });
}

describe("computeChannelAdminSnapshot", () => {
  it("aggregates per-channel stats and totals", () => {
    const ch1 = channel("c1", "کافه‌گردی", "cafe");
    const ch2 = channel("c2", "کتابخوانی", "book");
    const plans: ChannelPlanLite[] = [
      { id: "p1", channelId: "c1" },
      { id: "p2", channelId: "c1" },
      { id: "p3", channelId: "c2" },
      { id: "p4", channelId: null }, // un-channelled plan — not counted
    ];
    const occurrences = [
      occ({ id: "o1", planId: "p1" }),
      occ({ id: "o2", planId: "p2" }),
      occ({ id: "o3", planId: "p3" }),
    ];
    const orders = [
      order({ id: "d1", occurrenceId: "o1", status: "paid", amount: 100_000 }),
      order({ id: "d2", occurrenceId: "o1", status: "paid", amount: 50_000 }),
      order({ id: "d3", occurrenceId: "o3", status: "held", amount: 10_000 }),
    ];
    const tickets = [
      Ticket.fromPersistence({ id: "t1", occurrenceId: "o1", status: "checked_in", expiresAt: null }),
      Ticket.fromPersistence({ id: "t2", occurrenceId: "o1", status: "issued", expiresAt: null }),
    ];
    const requests: JoinRequestLite[] = [
      { id: "r1", occurrenceId: "o1", status: "pending", requestedAt: NOW },
    ];

    const snap = computeChannelAdminSnapshot([ch1, ch2], plans, occurrences, orders, tickets, requests, NOW);

    expect(snap.rows).toHaveLength(2);
    const row1 = snap.rows.find((r) => r.channelId === "c1")!;
    expect(row1.planCount).toBe(2);
    expect(row1.occurrenceCount).toBe(2);
    expect(row1.openRequestCount).toBe(1);
    expect(row1.paidOrderCount).toBe(2);
    expect(row1.revenueTomans).toBe(150_000);
    expect(row1.checkedInCount).toBe(1);

    const row2 = snap.rows.find((r) => r.channelId === "c2")!;
    expect(row2.planCount).toBe(1);
    expect(row2.paidOrderCount).toBe(0);

    // funnel: 3 plans → 3 occurrences → 1 request → 2 paid → 2 issued → 1 checked-in
    expect(snap.funnel.map((f) => f.count)).toEqual([3, 3, 1, 2, 2, 1]);
  });

  it("sorts rows by revenue desc", () => {
    const chA = channel("a", "پردرآمد", "rich");
    const chB = channel("b", "کم‌درآمد", "poor");
    const orders = [
      order({ id: "ra", occurrenceId: "oa", status: "paid", amount: 999_000 }),
      order({ id: "rb", occurrenceId: "ob", status: "paid", amount: 1_000 }),
    ];
    const occurrences = [occ({ id: "oa", planId: "pa" }), occ({ id: "ob", planId: "pb" })];
    const plans: ChannelPlanLite[] = [
      { id: "pa", channelId: "a" },
      { id: "pb", channelId: "b" },
    ];
    const snap = computeChannelAdminSnapshot([chB, chA], plans, occurrences, orders, [], [], NOW);
    expect(snap.rows[0]!.channelId).toBe("a");
    expect(snap.rows[1]!.channelId).toBe("b");
  });
});

describe("channelAdminToCsv", () => {
  it("emits a header and one line per channel", () => {
    const ch = channel("c1", "کافه‌گردی", "cafe");
    const plans: ChannelPlanLite[] = [{ id: "p1", channelId: "c1" }];
    const snap = computeChannelAdminSnapshot([ch], plans, [occ({ id: "o1", planId: "p1" })], [], [], [], NOW);
    const csv = channelAdminToCsv(snap);
    const lines = csv.split("\n");
    expect(lines[0]).toContain("درآمد (تومان)");
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain("کافه‌گردی");
  });
});
