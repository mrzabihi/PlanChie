/**
 * Eligible set for the «غافلگیرم کن» wheel — built from the SAME discovery
 * rules and publish rules as the discover page (directive §۴ step 1).
 *
 *  - Plans: the discovery universe (demo-week + published public dev plans)
 *    filtered by `filterAndRank` (city, Tehran time window, world, search
 *    text, type, price, scope), then the publish/actionability guards:
 *    cancelled / finished / suspended / full capacity / private / confidential
 *    are excluded. Admin priority never bypasses these.
 *  - Groups: public, non-deleted channels that are joinable (open/approval),
 *    not owned by the viewer, and that can satisfy the mandatory filters.
 *    A group cannot satisfy a time/place/delivery/world filter, so it is NOT
 *    assumed matching when one of those is active.
 *  - Gifts: active campaigns with stock and budget remaining, only for an
 *    authenticated account, and only when the caps allow it.
 */

import { isDevNoDbMode } from "../../dev-mode";
import { devListChannels } from "../../channel/dev-store";
import { devListPublishedPublic, type DevPlan } from "../../plan/dev-store";
import { demoWeekPlans } from "../demo-week";
import { filterAndRank, isLive } from "../readmodel";
import type { DiscoveryFilters, DiscoveryPlan } from "../types";
import type { WheelGroup } from "./types";

/** Statuses that are never actionable for a wheel result. */
const EXCLUDED_PLAN_STATUSES = new Set([
  "draft",
  "pending_review",
  "needs_revision",
  "rejected",
  "cancelled",
  "archived",
  "completed",
  "full",
  "suspended",
  "blocked",
]);

function devToDiscovery(p: DevPlan, now: number): DiscoveryPlan {
  return {
    id: p.id,
    title: p.title,
    summary: p.description,
    world: p.world,
    deliveryMode: p.deliveryMode,
    priceModel: p.priceModel,
    capacity: p.capacity,
    seatsTaken: p.seatsTaken,
    startsAt: p.startsAt,
    endsAt: p.endsAt,
    venue: {
      venueName: p.location?.venueName ?? null,
      addressBand: p.location?.addressBand ?? null,
      city: p.location?.city ?? null,
      lat: p.location?.lat ?? null,
      lng: p.location?.lng ?? null,
      addressRevealAt: p.location?.addressRevealAt ?? null,
    },
    live: false,
    demo: true,
    source: "planchie-dev",
    checkedAt: new Date(Math.max(now, p.createdAt)).toISOString(),
    confidence: 0.4,
    artChoice: p.artChoice
      ? { kind: p.artChoice.kind, id: p.artChoice.kind === "sticker" ? p.artChoice.id : null }
      : null,
    kind: "plan",
    occurrenceId: null,
    priceUnit: p.priceModel === "paid" ? "نفر" : null,
    status: p.status,
    joinPolicy: p.joinPolicy,
  };
}

/** The discovery universe (same as the discover page). */
export function wheelUniverse(now: number): DiscoveryPlan[] {
  if (!isDevNoDbMode()) return [];
  return [
    ...demoWeekPlans(now),
    ...devListPublishedPublic().map((p) => devToDiscovery(p, now)),
  ].map((p) => ({ ...p, live: isLive(p, now) }));
}

/** Is a plan actionable for the wheel right now? */
export function isPlanEligible(plan: DiscoveryPlan, now: number): { ok: boolean; reason: string | null } {
  if (plan.status && EXCLUDED_PLAN_STATUSES.has(plan.status)) {
    return { ok: false, reason: "وضعیت این پلن برای نمایش در گردونه مناسب نیست" };
  }
  if (plan.endsAt !== null && Date.parse(plan.endsAt) < now) {
    return { ok: false, reason: "این پلن تمام شده است" };
  }
  if (plan.capacity !== null && plan.seatsTaken >= plan.capacity) {
    return { ok: false, reason: "ظرفیت این پلن پر شده است" };
  }
  return { ok: true, reason: null };
}

/** Eligible plans for the frozen filters. */
export function eligiblePlans(filters: DiscoveryFilters, now: number): DiscoveryPlan[] {
  const universe = wheelUniverse(now);
  const ranked = filterAndRank(universe, filters, now);
  return ranked.filter((p) => isPlanEligible(p, now).ok);
}

/** Does the filter set contain a constraint a group cannot satisfy? */
export function groupBlockedByFilters(filters: DiscoveryFilters): string | null {
  if (filters.when !== undefined || filters.date !== undefined || filters.hour !== undefined) {
    return "فیلتر زمانی روی گروه‌ها اعمال نمی‌شود";
  }
  if (filters.from !== undefined || filters.to !== undefined) {
    return "فیلتر بازهٔ زمانی روی گروه‌ها اعمال نمی‌شود";
  }
  if (filters.world !== undefined && filters.world !== "") {
    return "فیلتر جهان روی گروه‌ها اعمال نمی‌شود";
  }
  if (filters.deliveryMode !== undefined) {
    return "فیلتر نوع برگزاری روی گروه‌ها اعمال نمی‌شود";
  }
  if (filters.destination !== undefined && filters.destination !== "") {
    return "فیلتر شهر روی گروه‌ها اعمال نمی‌شود";
  }
  if (filters.lat !== undefined && filters.lng !== undefined) {
    return "فیلتر مکانی روی گروه‌ها اعمال نمی‌شود";
  }
  if (filters.scope !== undefined) {
    return "فیلتر محدوده روی گروه‌ها اعمال نمی‌شود";
  }
  return null;
}

function groupMatchesQuery(group: WheelGroup, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (needle === "") return true;
  const hay = `${group.name} ${group.description ?? ""} ${group.topic ?? ""}`.toLowerCase();
  return hay.includes(needle);
}

/** Eligible groups for the frozen filters and viewer. */
export function eligibleGroups(
  filters: DiscoveryFilters,
  viewerId: string | null,
  now: number,
): WheelGroup[] {
  if (!isDevNoDbMode()) return [];
  if (groupBlockedByFilters(filters) !== null) return [];
  const out: WheelGroup[] = [];
  for (const c of devListChannels()) {
    if (c.visibility !== "public") continue;
    if (c.joinPolicy === "invite_only") continue;
    if (viewerId !== null && c.ownerId === viewerId) continue;
    const group: WheelGroup = {
      id: c.id,
      name: c.name,
      description: c.description,
      topic: null,
      joinPolicy: c.joinPolicy,
      priceModel: "free",
      price: null,
      artChoice: c.artChoice,
      handle: c.handle,
    };
    if (filters.q && !groupMatchesQuery(group, filters.q)) continue;
    if (filters.price !== undefined && group.priceModel !== filters.price) continue;
    if (filters.freeOnly === true && group.priceModel !== "free") continue;
    out.push(group);
  }
  return out;
}

/** A real, human-readable reason for a plan pick. */
export function planReason(plan: DiscoveryPlan, interests: string[]): string {
  if (plan.live) return "چون همین حالا در جریان است و هنوز جا دارد";
  if (plan.world && interests.includes(plan.world)) {
    return `با فیلتر ${plan.world} تو هماهنگه`;
  }
  if (plan.world) return `از جهان ${plan.world} و سازگار با فیلترهات`;
  return "با فیلترهایت هماهنگ است";
}

export function groupReason(group: WheelGroup): string {
  if (group.joinPolicy === "open") return "گروهی باز برای پیوستن";
  return "گروهی که با درخواست پیوستن همراه می‌شی";
}

export function giftReason(): string {
  return "یه هدیه واقعی از کمپین فعال";
}
