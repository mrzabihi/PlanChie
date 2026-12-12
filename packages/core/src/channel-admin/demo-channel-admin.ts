import { Channel } from "../channel/channel.entity";
import { Occurrence } from "../occurrence/occurrence.entity";
import { Order } from "../order/order.entity";
import { Ticket } from "../check-in/check-in.entity";
import { computeChannelAdminSnapshot, type ChannelAdminSnapshot, type ChannelPlanLite } from "./readmodel";

/**
 * Demo channel admin snapshot (CIMO phase 7) — a deterministic, clearly-labelled
 * per-channel operational summary so «کانال‌های من» has honest sample data in
 * dev/no-DB mode. Every number here is fictional; the UI MUST badge it
 * «نمونه/توسعه».
 */

const MIN = 60_000;

/** Build a sample channel admin snapshot around `now`. Deterministic. */
export function demoChannelAdminSnapshot(now: Date = new Date()): ChannelAdminSnapshot & { demo: true; source: "planchie-demo" } {
  const channels = [
    Channel.fromPersistence({ id: "ch-cafe", ownerId: "host-1", handle: "@cafe-gardi", name: "کافه‌گردی تهران", visibility: "public", joinPolicy: "approval" }),
    Channel.fromPersistence({ id: "ch-ketab", ownerId: "host-2", handle: "@ketabkhani", name: "کتاب‌خوانی جمعی", visibility: "public", joinPolicy: "open" }),
    Channel.fromPersistence({ id: "ch-tabiat", ownerId: "host-3", handle: "@tabiatgardi", name: "طبیعت‌گردی", visibility: "secret", joinPolicy: "invite_only" }),
  ];

  const plans: ChannelPlanLite[] = [
    { id: "p-cafe-1", channelId: "ch-cafe" },
    { id: "p-cafe-2", channelId: "ch-cafe" },
    { id: "p-ketab-1", channelId: "ch-ketab" },
    { id: "p-tabiat-1", channelId: "ch-tabiat" },
  ];

  const occurrences = [
    Occurrence.fromPersistence({ id: "o-cafe-1", planId: "p-cafe-1", status: "scheduled", timezone: "Asia/Tehran", startsAt: new Date(now.getTime() + 60 * MIN), endsAt: null, capacity: 20, seatsTaken: 18 }),
    Occurrence.fromPersistence({ id: "o-cafe-2", planId: "p-cafe-2", status: "scheduled", timezone: "Asia/Tehran", startsAt: new Date(now.getTime() + 180 * MIN), endsAt: null, capacity: 12, seatsTaken: 5 }),
    Occurrence.fromPersistence({ id: "o-ketab-1", planId: "p-ketab-1", status: "scheduled", timezone: "Asia/Tehran", startsAt: new Date(now.getTime() + 90 * MIN), endsAt: null, capacity: null, seatsTaken: 0 }),
    Occurrence.fromPersistence({ id: "o-tabiat-1", planId: "p-tabiat-1", status: "scheduled", timezone: "Asia/Tehran", startsAt: new Date(now.getTime() + 240 * MIN), endsAt: null, capacity: 8, seatsTaken: 8 }),
  ];

  const orders = [
    Order.fromPersistence({ id: "d-cafe-1", occurrenceId: "o-cafe-1", status: "paid", amount: 250_000, holdExpiresAt: null }),
    Order.fromPersistence({ id: "d-cafe-2", occurrenceId: "o-cafe-1", status: "paid", amount: 150_000, holdExpiresAt: null }),
    Order.fromPersistence({ id: "d-cafe-3", occurrenceId: "o-cafe-2", status: "paid", amount: 90_000, holdExpiresAt: null }),
    Order.fromPersistence({ id: "d-tabiat-1", occurrenceId: "o-tabiat-1", status: "held", amount: 200_000, holdExpiresAt: new Date(now.getTime() - 3 * MIN) }),
  ];

  const tickets = [
    Ticket.fromPersistence({ id: "t-cafe-1", occurrenceId: "o-cafe-1", status: "issued", expiresAt: null }),
    Ticket.fromPersistence({ id: "t-cafe-2", occurrenceId: "o-cafe-1", status: "checked_in", expiresAt: null }),
    Ticket.fromPersistence({ id: "t-tabiat-1", occurrenceId: "o-tabiat-1", status: "checked_in", expiresAt: null }),
  ];

  const requests = [
    { id: "r-cafe-1", occurrenceId: "o-cafe-1", status: "pending" as const, requestedAt: new Date(now.getTime() - 70 * MIN) },
    { id: "r-ketab-1", occurrenceId: "o-ketab-1", status: "pending" as const, requestedAt: new Date(now.getTime() - 15 * MIN) },
    { id: "r-cafe-2", occurrenceId: "o-cafe-2", status: "approved" as const, requestedAt: new Date(now.getTime() - 120 * MIN) },
  ];

  const snapshot = computeChannelAdminSnapshot(channels, plans, occurrences, orders, tickets, requests, now);
  return { ...snapshot, demo: true, source: "planchie-demo" };
}
