import type { JoinRequestStatus } from "@planchie/db";
import { Occurrence } from "../occurrence/occurrence.entity";
import { Order } from "../order/order.entity";
import { Ticket } from "../check-in/check-in.entity";

/**
 * Live operations readmodel (CIMO phase 7) — the «همین الان چه خبره؟» brain.
 *
 * Pure and store-free: it takes the relevant entities (occurrences, orders,
 * tickets, join requests) plus an explicit `now` and derives the operational
 * snapshot the admin panel renders. No DB, no I/O — fully unit-testable and
 * honest: it only derives signals the inputs actually support.
 */

export interface JoinRequestLite {
  id: string;
  occurrenceId: string;
  status: JoinRequestStatus;
  requestedAt: Date;
}

export type OpsSeverity = "info" | "warning" | "critical";

export interface OpsSignal {
  id: string;
  severity: OpsSeverity;
  title_fa: string;
  detail_fa: string;
  count: number;
}

export interface OperationsSnapshot {
  asOf: string;
  /** Occurrences live right now (started, not ended, not closed). */
  inProgressOccurrences: number;
  /** Occurrences starting within the next hour (not started, not closed). */
  aboutToStartOccurrences: number;
  openJoinRequests: number;
  /** Age in minutes of the oldest still-open request, or null when none. */
  oldestOpenRequestAgeMinutes: number | null;
  /** Orders on a seat hold whose hold is already past (money risk). */
  expiredHolds: number;
  /** Orders on a seat hold expiring within the next 15 minutes. */
  holdsNearExpiry: number;
  /** Sum of confirmed (paid) orders, in toman. */
  paidAmountTomans: number;
  paidOrders: number;
  /** Tickets issued or checked in (admission granted). */
  issuedTickets: number;
  checkedInTickets: number;
  signals: OpsSignal[];
}

const MINUTE = 60_000;

function minutesBetween(earlier: Date, later: Date): number {
  return Math.max(0, Math.round((later.getTime() - earlier.getTime()) / MINUTE));
}

/** Aggregate a list of occurrences/orders/tickets/requests into a snapshot. */
export function computeOperationsSnapshot(
  occurrences: Occurrence[],
  orders: Order[],
  tickets: Ticket[],
  requests: JoinRequestLite[],
  now: Date,
): OperationsSnapshot {
  const aboutToWindow = now.getTime() + 60 * MINUTE;

  let inProgress = 0;
  let aboutToStart = 0;
  for (const occ of occurrences) {
    if (occ.isClosed()) continue;
    if (occ.isLive(now)) inProgress += 1;
    else if (occ.startsAt && occ.startsAt.getTime() > now.getTime() && occ.startsAt.getTime() <= aboutToWindow) {
      aboutToStart += 1;
    }
  }

  const open = requests.filter((r) => r.status === "pending");
  let oldest: number | null = null;
  for (const r of open) {
    const age = minutesBetween(r.requestedAt, now);
    if (oldest === null || age > oldest) oldest = age;
  }

  let expiredHolds = 0;
  let holdsNearExpiry = 0;
  let paidAmount = 0;
  let paidOrders = 0;
  for (const o of orders) {
    if (o.status === "paid") {
      paidOrders += 1;
      paidAmount += o.amount;
      continue;
    }
    // Seat holds only: created/held/awaiting_payment carry a holdExpiresAt.
    if (o.holdExpiresAt) {
      if (o.holdExpiresAt <= now) expiredHolds += 1;
      else if (o.holdExpiresAt.getTime() <= now.getTime() + 15 * MINUTE) holdsNearExpiry += 1;
    }
  }

  let issued = 0;
  let checkedIn = 0;
  for (const t of tickets) {
    if (t.status === "issued") issued += 1;
    if (t.status === "checked_in") {
      issued += 1;
      checkedIn += 1;
    }
  }

  const signals: OpsSignal[] = [];

  if (inProgress > 0) {
    signals.push({
      id: "in-progress",
      severity: "info",
      title_fa: "نوبت در جریان",
      detail_fa: "نوبت‌هایی که همین حالا در حال برگزاری‌اند.",
      count: inProgress,
    });
  }
  if (aboutToStart > 0) {
    signals.push({
      id: "about-to-start",
      severity: "info",
      title_fa: "در آستانه شروع",
      detail_fa: "نوبت‌هایی که تا یک ساعت دیگر شروع می‌شوند.",
      count: aboutToStart,
    });
  }

  if (open.length > 0) {
    signals.push({
      id: "open-requests",
      severity: oldest !== null && oldest >= 60 ? "warning" : "info",
      title_fa: "درخواست باز",
      detail_fa:
        oldest !== null
          ? `قدیمی‌ترین درخواست باز ${oldest} دقیقه است.`
          : "درخواست‌هایی که هنوز تصمیم نگرفته‌اند.",
      count: open.length,
    });
  }

  if (expiredHolds > 0) {
    signals.push({
      id: "expired-holds",
      severity: "critical",
      title_fa: "نگهداشت منقضی",
      detail_fa: "سفارش‌هایی که نگهداشت صندلی‌شان گذشته اما هنوز نهایی نشده‌اند.",
      count: expiredHolds,
    });
  }
  if (holdsNearExpiry > 0) {
    signals.push({
      id: "holds-near-expiry",
      severity: "warning",
      title_fa: "نگهداشت نزدیک انقضا",
      detail_fa: "نگهداشت‌هایی که تا ۱۵ دقیقه دیگر منقضی می‌شوند.",
      count: holdsNearExpiry,
    });
  }

  // Unissued-ticket heuristic: a paid order that has no matching issued ticket.
  // The schema scopes tickets to occurrence (not order), so this is an
  // aggregate delta — surfaced as a verification prompt, never as a hard claim.
  const possibleUnissued = Math.max(0, paidOrders - issued);
  if (possibleUnissued > 0) {
    signals.push({
      id: "possible-unissued-tickets",
      severity: "warning",
      title_fa: "بلیت صادرنشده (تقریبی)",
      detail_fa: "سفارش قطعی بیش از بلیت صادرشده؛ نیاز به تطبیق order↔ticket.",
      count: possibleUnissued,
    });
  }

  return {
    asOf: now.toISOString(),
    inProgressOccurrences: inProgress,
    aboutToStartOccurrences: aboutToStart,
    openJoinRequests: open.length,
    oldestOpenRequestAgeMinutes: oldest,
    expiredHolds,
    holdsNearExpiry,
    paidAmountTomans: paidAmount,
    paidOrders,
    issuedTickets: issued,
    checkedInTickets: checkedIn,
    signals,
  };
}
