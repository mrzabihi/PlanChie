import { Channel } from "../channel/channel.entity";
import { Occurrence } from "../occurrence/occurrence.entity";
import { Order } from "../order/order.entity";
import { Ticket } from "../check-in/check-in.entity";
import type { JoinRequestLite } from "../operations/readmodel";

/**
 * Channel admin readmodel (CIMO phase 7) — per-channel operational stats and
 * an honest participation funnel, plus a CSV serializer for export.
 *
 * Pure and store-free. The funnel only counts stages the inputs actually
 * support (plan → occurrence → request → paid order → issued ticket → check-in);
 * impressions/discovery clicks are NOT included because no event store feeds
 * them yet — that stage is deliberately absent rather than fabricated.
 */

/** A plan reduced to just the fields channel stats need. */
export interface ChannelPlanLite {
  id: string;
  channelId: string | null;
}

export interface ChannelAdminRow {
  channelId: string;
  name: string;
  handle: string;
  planCount: number;
  occurrenceCount: number;
  openRequestCount: number;
  paidOrderCount: number;
  revenueTomans: number;
  checkedInCount: number;
}

export interface FunnelStage {
  stage_fa: string;
  count: number;
}

export interface ChannelAdminSnapshot {
  asOf: string;
  rows: ChannelAdminRow[];
  funnel: FunnelStage[];
}

/** Aggregate per-channel stats and a participation funnel. */
export function computeChannelAdminSnapshot(
  channels: Channel[],
  plans: ChannelPlanLite[],
  occurrences: Occurrence[],
  orders: Order[],
  tickets: Ticket[],
  requests: JoinRequestLite[],
  now: Date,
): ChannelAdminSnapshot {
  const rows: ChannelAdminRow[] = [];
  let planTotal = 0;
  let occTotal = 0;
  let paidTotal = 0;
  let checkinTotal = 0;

  for (const ch of channels) {
    const planIds = new Set(plans.filter((p) => p.channelId === ch.id).map((p) => p.id));
    const occIds = new Set(occurrences.filter((o) => planIds.has(o.planId)).map((o) => o.id));
    const openReq = requests.filter((r) => occIds.has(r.occurrenceId) && r.status === "pending").length;
    const paid = orders.filter((o) => o.occurrenceId !== null && occIds.has(o.occurrenceId) && o.status === "paid");
    const revenue = paid.reduce((sum, o) => sum + o.amount, 0);
    const checkedIn = tickets.filter((t) => t.occurrenceId !== null && occIds.has(t.occurrenceId) && t.status === "checked_in").length;

    rows.push({
      channelId: ch.id,
      name: ch.toJSON().name,
      handle: ch.handle,
      planCount: planIds.size,
      occurrenceCount: occIds.size,
      openRequestCount: openReq,
      paidOrderCount: paid.length,
      revenueTomans: revenue,
      checkedInCount: checkedIn,
    });

    planTotal += planIds.size;
    occTotal += occIds.size;
    paidTotal += paid.length;
    checkinTotal += checkedIn;
  }

  rows.sort((a, b) => b.revenueTomans - a.revenueTomans);

  const totalRequests = requests.length;
  const issued = tickets.filter((t) => t.status === "issued" || t.status === "checked_in").length;
  const funnel: FunnelStage[] = [
    { stage_fa: "پلن", count: planTotal },
    { stage_fa: "نوبت", count: occTotal },
    { stage_fa: "درخواست", count: totalRequests },
    { stage_fa: "سفارش قطعی", count: paidTotal },
    { stage_fa: "بلیت صادر", count: issued },
    { stage_fa: "ورود", count: checkinTotal },
  ];

  return { asOf: now.toISOString(), rows, funnel };
}

/** Serialize the channel admin snapshot to CSV (stable column order). */
export function channelAdminToCsv(snapshot: ChannelAdminSnapshot): string {
  const header = ["کانال", "دستگیره", "پلن", "نوبت", "درخواست باز", "سفارش قطعی", "درآمد (تومان)", "ورود موفق"];
  const lines = [header.join(",")];
  for (const r of snapshot.rows) {
    lines.push(
      [r.name, r.handle, r.planCount, r.occurrenceCount, r.openRequestCount, r.paidOrderCount, r.revenueTomans, r.checkedInCount].join(","),
    );
  }
  return lines.join("\n");
}
