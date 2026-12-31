/**
 * «غافلگیرم کن» wheel usecases — server-authoritative spin flow.
 *
 * Flow (directive §۵):
 *  1. `getWheelAvailability` — light request: status, spin permission,
 *     available types, limitation reason.
 *  2. `startSpin` — freezes the filters, re-validates, selects the winner
 *     server-side, records the spin with `revealAt = now + 5000ms`, returns
 *     only the spin id + timing (never the result before reveal).
 *  3. `getSpin` — owner-only; pending before `revealAt`, then the result.
 *     Re-evaluates content access at reveal and replaces an ineligible result
 *     in the same attempt.
 *  4. `getLastResult` — last-result recovery for refresh / multiple tabs.
 *
 * The browser never sends a winner id/weight/value and never decides the
 * winner. The animation length is fixed at 5000ms; the server clock is the
 * authority for `revealAt`.
 */

import { Errors } from "@planchie/shared";
import { devGetChannel } from "../../channel/dev-store";
import type { DiscoveryFilters, DiscoveryPlan } from "../types";
import {
  devAllocateGift,
  devGetAllocationBySpin,
  devGetSpin,
  devGetSpinByIdempotency,
  devGetWheelPolicy,
  devInsertSpin,
  devLastRevealedSpin,
  devLastRevealedSpinOfType,
  devListAllocationsByUser,
  devListCampaigns,
  devListPriorities,
  devListSpinsByOwner,
  devRecordWheelCardView,
  devRecordWheelReportEvent,
  devUpdateSpin,
  devWheelId,
} from "./dev-store";
import {
  eligibleGroups,
  eligiblePlans,
  giftReason,
  groupReason,
  isPlanEligible,
  planReason,
} from "./eligibility";
import {
  isWithinWindow,
  nextWindowOpen,
  tehranDayKey,
} from "./policy";
import {
  drawType,
  effectiveTypeWeights,
  excludePrevious,
  itemWeight,
  pickWeighted,
  secureRandomInt,
  type RandomInt,
} from "./selection";
import type {
  SpinRecord,
  SpinRevealResponse,
  SpinStartResponse,
  WheelAvailability,
  WheelFilterSummary,
  WheelGift,
  WheelGiftAllocation,
  WheelGiftCampaign,
  WheelGroup,
  WheelPlacement,
  WheelPolicy,
  WheelResultPayload,
  WheelResultType,
} from "./types";

export interface WheelViewer {
  userId: string | null;
}

/** Non-sensitive filter summary stored on a spin (never raw search text). */
export function summarizeFilters(filters: DiscoveryFilters): WheelFilterSummary {
  return {
    city: filters.destination ?? filters.city ?? null,
    when: filters.when ?? null,
    date: filters.date ?? null,
    world: filters.world ?? null,
    price: filters.price ?? (filters.freeOnly ? "free" : null),
    deliveryMode: filters.deliveryMode ?? null,
    kinds: filters.kinds ?? [],
    hasQuery: !!(filters.q && filters.q.trim() !== ""),
    interests: filters.interests ?? [],
  };
}

/** The frozen filters used for selection (no cursor/limit/sort). */
export function frozenFilters(filters: DiscoveryFilters): DiscoveryFilters {
  return {
    when: filters.when,
    date: filters.date,
    hour: filters.hour,
    tz: filters.tz,
    destination: filters.destination,
    lat: filters.lat,
    lng: filters.lng,
    radiusKm: filters.radiusKm,
    world: filters.world,
    deliveryMode: filters.deliveryMode,
    price: filters.price,
    freeOnly: filters.freeOnly,
    q: filters.q,
    interests: filters.interests,
    city: filters.city,
    scope: filters.scope,
    kinds: filters.kinds,
    categoryIds: filters.categoryIds,
    from: filters.from,
    to: filters.to,
  };
}

function isGiftAvailableFor(
  viewer: WheelViewer,
  policy: WheelPolicy,
  now: number,
): { available: boolean; campaign: WheelGiftCampaign | null } {
  if (viewer.userId === null) return { available: false, campaign: null };
  // §7.3 — while the experimental sample switch is on, the wheel is a test
  // surface: no real gift code may be allocated from it.
  if (policy.includeSamples) return { available: false, campaign: null };
  const campaigns = devListCampaigns().filter((c) => c.status === "active");
  for (const c of campaigns) {
    if (c.remainingStock <= 0) continue;
    if (c.budgetUsed + c.budgetCost > c.budgetTotal) continue;
    if (c.expiresAt !== null && Date.parse(c.expiresAt) < now) continue;
    // Per-user cap across all campaigns.
    const userAllocations = devListAllocationsByUser(viewer.userId);
    if (userAllocations.length >= policy.giftCaps.perUser) continue;
    // Per-campaign cap.
    const campaignCount = userAllocations.filter((a) => a.campaignId === c.id).length;
    if (campaignCount >= Math.min(c.perUserCap, policy.giftCaps.perCampaign)) continue;
    // Daily cap (Tehran day).
    const today = tehranDayKey(now);
    const dailyCount = userAllocations.filter((a) => tehranDayKey(a.allocatedAt) === today).length;
    if (dailyCount >= Math.min(c.dailyCap, policy.giftCaps.daily)) continue;
    // Total cap.
    if (devListAllocationsByUser(viewer.userId).length >= policy.giftCaps.total) continue;
    return { available: true, campaign: c };
  }
  return { available: false, campaign: null };
}

function hasContent(
  filters: DiscoveryFilters,
  viewer: WheelViewer,
  now: number,
  includeSamples: boolean,
): { plans: DiscoveryPlan[]; groups: WheelGroup[] } {
  const plans = eligiblePlans(filters, now, includeSamples);
  const groups = eligibleGroups(filters, viewer.userId, now, includeSamples);
  return { plans, groups };
}

/** Light availability check — no spin is created. */
export function getWheelAvailability(
  filters: DiscoveryFilters,
  viewer: WheelViewer,
  now: number,
  placement?: WheelPlacement,
): WheelAvailability {
  const policy = devGetWheelPolicy();
  const frozen = frozenFilters(filters);
  const { plans, groups } = hasContent(frozen, viewer, now, policy.includeSamples);
  const gift = isGiftAvailableFor(viewer, policy, now);

  const planAvailable = plans.length > 0;
  const groupAvailable = groups.length > 0;
  const giftAvailable = gift.available;
  const typeWeights = effectiveTypeWeights({
    configured: policy.typeShares,
    planAvailable,
    groupAvailable,
    giftAvailable,
  });

  const availableTypes: WheelResultType[] = [];
  if (planAvailable) availableTypes.push("plan");
  if (groupAvailable) availableTypes.push("group");
  if (giftAvailable) availableTypes.push("gift");

  const base: WheelAvailability = {
    status: "ready",
    canSpin: true,
    reason_fa: null,
    nextAttemptAt: null,
    availableTypes,
    giftAvailable,
    giftRequiresLogin: viewer.userId === null,
    policyVersion: policy.version,
    animationMs: policy.animationMs,
    design: policy.design,
    typeWeights,
  };

  if (policy.emergencyStop) {
    return { ...base, status: "disabled", canSpin: false, reason_fa: "گردونه موقتاً متوقف شده است" };
  }
  if (!policy.enabled) {
    return { ...base, status: "disabled", canSpin: false, reason_fa: "گردونه در حال حاضر غیرفعال است" };
  }
  if (placement !== undefined && !policy.placements[placement]) {
    return {
      ...base,
      status: "disabled",
      canSpin: false,
      reason_fa: "گردونه در این بخش غیرفعال است",
    };
  }
  if (!isWithinWindow(policy, now)) {
    const next = nextWindowOpen(policy, now);
    return {
      ...base,
      status: "closed",
      canSpin: false,
      reason_fa: "گردونه در این ساعت فعال نیست",
      nextAttemptAt: next !== null ? new Date(next).toISOString() : null,
    };
  }
  if (availableTypes.length === 0) {
    return {
      ...base,
      status: "empty",
      canSpin: false,
      reason_fa: "گزینه‌ای برای این فیلترها پیدا نشد؛ فیلترها را تغییر بده",
    };
  }

  // Attempt limits (per account per Tehran day + cooldown).
  if (viewer.userId !== null) {
    const spins = devListSpinsByOwner(viewer.userId);
    const today = tehranDayKey(now);
    const todayCount = spins.filter((s) => tehranDayKey(s.createdAt) === today).length;
    if (todayCount >= policy.attemptLimits.perUserPerDay) {
      return {
        ...base,
        status: "limited",
        canSpin: false,
        reason_fa: "سقف تلاش امروزت پر شده است؛ فردا دوباره امتحان کن",
      };
    }
    const last = spins[0];
    if (last && now - last.createdAt < policy.attemptLimits.cooldownSeconds * 1000) {
      const next = last.createdAt + policy.attemptLimits.cooldownSeconds * 1000;
      return {
        ...base,
        status: "limited",
        canSpin: false,
        reason_fa: "کمی صبر کن و دوباره بچرخون",
        nextAttemptAt: new Date(next).toISOString(),
      };
    }
  }

  return base;
}

function pickPlan(
  plans: DiscoveryPlan[],
  previousId: string | null,
  interests: string[],
  priorityOf: (id: string) => number,
  randomInt: RandomInt,
): { plan: DiscoveryPlan; repeated: boolean } | null {
  const { pool, repeated } = excludePrevious(plans, previousId);
  const weighted = pool.map((p) => ({
    id: p.id,
    weight: itemWeight({
      id: p.id,
      priority: priorityOf(p.id),
      interestMatch: p.world !== null && interests.includes(p.world),
    }),
    plan: p,
  }));
  const picked = pickWeighted(weighted, randomInt);
  return picked ? { plan: picked.plan, repeated } : null;
}

function pickGroup(
  groups: WheelGroup[],
  previousId: string | null,
  priorityOf: (id: string) => number,
  randomInt: RandomInt,
): { group: WheelGroup; repeated: boolean } | null {
  const { pool, repeated } = excludePrevious(groups, previousId);
  const weighted = pool.map((g) => ({
    id: g.id,
    weight: itemWeight({ id: g.id, priority: priorityOf(g.id), interestMatch: false }),
    group: g,
  }));
  const picked = pickWeighted(weighted, randomInt);
  return picked ? { group: picked.group, repeated } : null;
}

function allocateGift(
  viewer: WheelViewer,
  policy: WheelPolicy,
  spinId: string,
  now: number,
): WheelGift | null {
  if (viewer.userId === null) return null;
  const userId = viewer.userId;
  const { campaign } = isGiftAvailableFor(viewer, policy, now);
  if (!campaign) return null;
  const code = campaign.codes.find(
    (c) => !devListAllocationsByUser(userId).some((a) => a.code === c),
  );
  if (!code) return null;
  const allocation: WheelGiftAllocation = {
    id: devWheelId("gift"),
    campaignId: campaign.id,
    userId,
    code,
    spinId,
    status: "allocated",
    allocatedAt: now,
    consumedAt: null,
    expiresAt: campaign.expiresAt !== null ? Date.parse(campaign.expiresAt) : null,
  };
  const created = devAllocateGift(allocation, campaign.id, campaign.budgetCost);
  if (!created) return null;
  return {
    allocationId: created.id,
    campaignId: campaign.id,
    title: campaign.title,
    kind: campaign.kind,
    value: campaign.value,
    maxDiscount: campaign.maxDiscount,
    minPurchase: campaign.minPurchase,
    allowedServices: campaign.allowedServices,
    expiresAt: campaign.expiresAt,
    code: created.code,
  };
}

function priorityMultiplier(itemType: "plan" | "group", itemId: string, now: number): number {
  const rules = devListPriorities();
  let multiplier = 1;
  for (const r of rules) {
    if (r.itemType !== itemType || r.itemId !== itemId) continue;
    if (r.paused) continue;
    if (r.startsAt !== null && Date.parse(r.startsAt) > now) continue;
    if (r.endsAt !== null && Date.parse(r.endsAt) < now) continue;
    multiplier = Math.max(multiplier, r.multiplier);
  }
  return Math.min(5, Math.max(1, multiplier));
}

export interface StartSpinInput {
  filters: DiscoveryFilters;
  viewer: WheelViewer;
  idempotencyKey: string;
  now: number;
  /** Which surface started the spin (appearance + analytics only). */
  placement?: WheelPlacement;
  /** Test-only injected randomness (defaults to the platform CSPRNG). */
  randomInt?: RandomInt;
}

/**
 * Start a spin. Returns only the spin id + timing; the result is stored
 * server-side and revealed by `getSpin` after `revealAt`.
 */
export function startSpin(input: StartSpinInput): SpinStartResponse {
  const { filters, viewer, idempotencyKey, now } = input;
  const randomInt = input.randomInt ?? secureRandomInt;
  const policy = devGetWheelPolicy();

  if (!idempotencyKey || idempotencyKey.length < 8) {
    throw Errors.invalid("کلید درخواست نامعتبر است");
  }

  // Idempotency: a repeated key returns the SAME spin (no new result/counter).
  const existing = devGetSpinByIdempotency(idempotencyKey);
  if (existing) {
    return {
      spinId: existing.id,
      status: "pending",
      startedAt: new Date(existing.startedAt).toISOString(),
      revealAt: new Date(existing.revealAt).toISOString(),
      remainingMs: Math.max(0, existing.revealAt - now),
      animationMs: policy.animationMs,
    };
  }

  const availability = getWheelAvailability(filters, viewer, now);
  if (!availability.canSpin) {
    throw Errors.invalid(availability.reason_fa ?? "در حال حاضر امکان چرخاندن نیست");
  }

  const frozen = frozenFilters(filters);
  const { plans, groups } = hasContent(frozen, viewer, now, policy.includeSamples);
  const gift = isGiftAvailableFor(viewer, policy, now);
  const typeWeights = effectiveTypeWeights({
    configured: policy.typeShares,
    planAvailable: plans.length > 0,
    groupAvailable: groups.length > 0,
    giftAvailable: gift.available,
  });

  const spinId = devWheelId("spin");
  const startedAt = now;
  const revealAt = now + policy.animationMs;

  const previousPlan = viewer.userId
    ? devLastRevealedSpinOfType(viewer.userId, "plan")?.resultRef ?? null
    : null;
  const previousGroup = viewer.userId
    ? devLastRevealedSpinOfType(viewer.userId, "group")?.resultRef ?? null
    : null;

  let resultType: WheelResultType | null = null;
  let resultPayload: WheelResultPayload | null = null;
  let resultRef: string | null = null;
  let replacementReason: string | null = null;

  // Draw the type; if the drawn type has no usable item (e.g. gift allocation
  // failed), fall back to a content type before the final commit.
  const drawn = drawType(typeWeights, randomInt);
  const order: WheelResultType[] = [];
  if (drawn) order.push(drawn);
  for (const t of ["plan", "group", "gift"] as WheelResultType[]) {
    if (!order.includes(t)) order.push(t);
  }

  for (const type of order) {
    if (type === "plan" && plans.length > 0) {
      const picked = pickPlan(
        plans,
        previousPlan,
        frozen.interests ?? [],
        (id) => priorityMultiplier("plan", id, now),
        randomInt,
      );
      if (picked) {
        resultType = "plan";
        resultRef = picked.plan.id;
        resultPayload = {
          type: "plan",
          plan: picked.plan,
          reason_fa: planReason(picked.plan, frozen.interests ?? []),
        };
        break;
      }
    }
    if (type === "group" && groups.length > 0) {
      const picked = pickGroup(
        groups,
        previousGroup,
        (id) => priorityMultiplier("group", id, now),
        randomInt,
      );
      if (picked) {
        resultType = "group";
        resultRef = picked.group.id;
        resultPayload = {
          type: "group",
          group: picked.group,
          reason_fa: groupReason(picked.group),
        };
        break;
      }
    }
    if (type === "gift" && gift.available) {
      const allocated = allocateGift(viewer, policy, spinId, now);
      if (allocated) {
        resultType = "gift";
        resultRef = allocated.allocationId;
        resultPayload = { type: "gift", gift: allocated, reason_fa: giftReason() };
        break;
      }
      replacementReason = "هدیه در دسترس نبود؛ جایگزین محتوایی انتخاب شد";
    }
  }

  if (!resultType || !resultPayload) {
    throw Errors.invalid("گزینه‌ای برای این فیلترها پیدا نشد؛ فیلترها را تغییر بده");
  }

  const spin: SpinRecord = {
    id: spinId,
    ownerId: viewer.userId,
    idempotencyKey,
    policyVersion: policy.version,
    filterSummary: summarizeFilters(frozen),
    placement: input.placement ?? "discover",
    startedAt,
    revealAt,
    status: "pending",
    resultType,
    resultRef,
    resultPayload,
    replacementReason,
    failureReason: null,
    createdAt: now,
  };
  const inserted = devInsertSpin(spin);
  if (!inserted) {
    // A concurrent request with the same key won the race — return its spin.
    const winner = devGetSpinByIdempotency(idempotencyKey);
    if (winner) {
      return {
        spinId: winner.id,
        status: "pending",
        startedAt: new Date(winner.startedAt).toISOString(),
        revealAt: new Date(winner.revealAt).toISOString(),
        remainingMs: Math.max(0, winner.revealAt - now),
        animationMs: policy.animationMs,
      };
    }
    throw Errors.internal();
  }

  return {
    spinId,
    status: "pending",
    startedAt: new Date(startedAt).toISOString(),
    revealAt: new Date(revealAt).toISOString(),
    remainingMs: Math.max(0, revealAt - now),
    animationMs: policy.animationMs,
  };
}

/** Re-evaluate a plan result at reveal; returns a replacement or null. */
function revalidatePlanResult(
  spin: SpinRecord,
  now: number,
): { payload: WheelResultPayload; ref: string } | null {
  const payload = spin.resultPayload;
  if (!payload || payload.type !== "plan") return null;
  const policy = devGetWheelPolicy();
  const check = isPlanEligible(payload.plan, now);
  // §7.3 — a sample plan is only valid while the experimental switch is on.
  const sampleHidden = payload.plan.demo && !policy.includeSamples;
  if (check.ok && !sampleHidden) return { payload, ref: payload.plan.id };
  // The plan became ineligible (cancelled / full / finished / sample hidden).
  // Find a valid content replacement in the SAME attempt (at most one).
  const filters = filtersFromSummary(spin.filterSummary);
  const plans = eligiblePlans(filters, now, policy.includeSamples).filter(
    (p) => p.id !== payload.plan.id,
  );
  if (plans.length === 0) return null;
  const replacement = plans[0]!;
  return {
    payload: {
      type: "plan",
      plan: replacement,
      reason_fa: planReason(replacement, spin.filterSummary.interests),
    },
    ref: replacement.id,
  };
}

/**
 * Re-evaluate a group result at reveal; returns a replacement or null.
 *
 * §7.3 — an admin delete (or a visibility/join-policy change) between start
 * and reveal MUST prevent disclosure of the item. At most ONE content
 * replacement is allowed in the same attempt; when none exists the spin fails
 * without revealing the deleted group.
 */
function revalidateGroupResult(
  spin: SpinRecord,
  now: number,
): { payload: WheelResultPayload; ref: string } | null {
  const payload = spin.resultPayload;
  if (!payload || payload.type !== "group") return null;
  const policy = devGetWheelPolicy();
  const channel = devGetChannel(payload.group.id);
  const stillJoinable =
    channel !== undefined &&
    channel.visibility === "public" &&
    channel.joinPolicy !== "invite_only";
  // §7.3 — a sample group is only valid while the experimental switch is on.
  const sampleHidden = payload.group.demo && !policy.includeSamples;
  if (stillJoinable && !sampleHidden) return { payload, ref: payload.group.id };
  const filters = filtersFromSummary(spin.filterSummary);
  const groups = eligibleGroups(filters, spin.ownerId, now, policy.includeSamples).filter(
    (g) => g.id !== payload.group.id,
  );
  if (groups.length === 0) return null;
  const replacement = groups[0]!;
  return {
    payload: {
      type: "group",
      group: replacement,
      reason_fa: groupReason(replacement),
    },
    ref: replacement.id,
  };
}

function filtersFromSummary(summary: WheelFilterSummary): DiscoveryFilters {
  return {
    destination: summary.city ?? undefined,
    when: (summary.when as DiscoveryFilters["when"]) ?? undefined,
    date: summary.date ?? undefined,
    world: summary.world ?? undefined,
    price: (summary.price as DiscoveryFilters["price"]) ?? undefined,
    deliveryMode: (summary.deliveryMode as DiscoveryFilters["deliveryMode"]) ?? undefined,
    kinds: summary.kinds.length > 0 ? (summary.kinds as DiscoveryFilters["kinds"]) : undefined,
    interests: summary.interests,
  };
}

/** Owner-only read of a spin. Pending before `revealAt`, then the result. */
export function getSpin(
  spinId: string,
  viewer: WheelViewer,
  now: number,
): SpinRevealResponse {
  const spin = devGetSpin(spinId);
  if (!spin) throw Errors.notFound("چرخش");
  // IDOR guard: a foreign spin is a 404, never a 403 (no existence probe).
  if (spin.ownerId !== viewer.userId) throw Errors.notFound("چرخش");

  const remainingMs = Math.max(0, spin.revealAt - now);
  if (now < spin.revealAt) {
    return {
      spinId: spin.id,
      status: "pending",
      revealAt: new Date(spin.revealAt).toISOString(),
      remainingMs,
      result: null,
      failureReason: null,
      replacementReason: null,
    };
  }

  if (spin.status === "revealed") {
    return {
      spinId: spin.id,
      status: "revealed",
      revealAt: new Date(spin.revealAt).toISOString(),
      remainingMs: 0,
      result: spin.resultPayload,
      failureReason: null,
      replacementReason: spin.replacementReason,
    };
  }
  if (spin.status === "failed") {
    return {
      spinId: spin.id,
      status: "failed",
      revealAt: new Date(spin.revealAt).toISOString(),
      remainingMs: 0,
      result: null,
      failureReason: spin.failureReason,
      replacementReason: spin.replacementReason,
    };
  }

  // Pending → reveal. Re-evaluate content access at reveal.
  if (spin.resultType === "plan") {
    const revalidated = revalidatePlanResult(spin, now);
    if (!revalidated) {
      const failed = devUpdateSpin(spin.id, {
        status: "failed",
        failureReason: "پلن انتخابی دیگر در دسترس نیست و جایگزینی پیدا نشد",
        replacementReason: "پلن انتخابی در زمان نمایش نامعتبر شد",
      });
      return {
        spinId: spin.id,
        status: "failed",
        revealAt: new Date(spin.revealAt).toISOString(),
        remainingMs: 0,
        result: null,
        failureReason: failed?.failureReason ?? "نتیجه در دسترس نیست",
        replacementReason: failed?.replacementReason ?? null,
      };
    }
    const updated = devUpdateSpin(spin.id, {
      status: "revealed",
      resultPayload: revalidated.payload,
      resultRef: revalidated.ref,
      replacementReason:
        revalidated.ref !== spin.resultRef
          ? "پلن انتخابی در زمان نمایش نامعتبر شد و جایگزین شد"
          : spin.replacementReason,
    });
    return {
      spinId: spin.id,
      status: "revealed",
      revealAt: new Date(spin.revealAt).toISOString(),
      remainingMs: 0,
      result: updated?.resultPayload ?? revalidated.payload,
      failureReason: null,
      replacementReason: updated?.replacementReason ?? null,
    };
  }

  // §7.3 — a group deleted (or made unjoinable) between start and reveal must
  // not be disclosed; at most one content replacement is allowed.
  if (spin.resultType === "group") {
    const revalidated = revalidateGroupResult(spin, now);
    if (!revalidated) {
      const failed = devUpdateSpin(spin.id, {
        status: "failed",
        failureReason: "گروه انتخابی دیگر در دسترس نیست و جایگزینی پیدا نشد",
        replacementReason: "گروه انتخابی در زمان نمایش نامعتبر شد",
      });
      return {
        spinId: spin.id,
        status: "failed",
        revealAt: new Date(spin.revealAt).toISOString(),
        remainingMs: 0,
        result: null,
        failureReason: failed?.failureReason ?? "نتیجه در دسترس نیست",
        replacementReason: failed?.replacementReason ?? null,
      };
    }
    const updated = devUpdateSpin(spin.id, {
      status: "revealed",
      resultPayload: revalidated.payload,
      resultRef: revalidated.ref,
      replacementReason:
        revalidated.ref !== spin.resultRef
          ? "گروه انتخابی در زمان نمایش نامعتبر شد و جایگزین شد"
          : spin.replacementReason,
    });
    return {
      spinId: spin.id,
      status: "revealed",
      revealAt: new Date(spin.revealAt).toISOString(),
      remainingMs: 0,
      result: updated?.resultPayload ?? revalidated.payload,
      failureReason: null,
      replacementReason: updated?.replacementReason ?? null,
    };
  }

  // Gift results are already validated at selection time.
  const updated = devUpdateSpin(spin.id, { status: "revealed" });
  return {
    spinId: spin.id,
    status: "revealed",
    revealAt: new Date(spin.revealAt).toISOString(),
    remainingMs: 0,
    result: updated?.resultPayload ?? spin.resultPayload,
    failureReason: null,
    replacementReason: updated?.replacementReason ?? spin.replacementReason,
  };
}

/** Last-result recovery for refresh / multiple tabs. */
export function getLastResult(
  viewer: WheelViewer,
  now: number,
): SpinRevealResponse | null {
  if (viewer.userId === null) return null;
  const spin = devLastRevealedSpin(viewer.userId);
  if (!spin) return null;
  return getSpin(spin.id, viewer, now);
}

/** The user's gift allocations (for «هدیه‌های من»). */
export function listMyGifts(viewer: WheelViewer): WheelGiftAllocation[] {
  if (viewer.userId === null) return [];
  return devListAllocationsByUser(viewer.userId);
}

/** Look up the allocation for a spin (owner-only). */
export function getGiftForSpin(spinId: string, viewer: WheelViewer): WheelGiftAllocation | null {
  const spin = devGetSpin(spinId);
  if (!spin || spin.ownerId !== viewer.userId) return null;
  return devGetAllocationBySpin(spinId);
}

/** Is the wheel enabled at all (for the discover page to render the card)? */
export function isWheelEnabled(): boolean {
  const policy = devGetWheelPolicy();
  return policy.enabled && !policy.emergencyStop;
}

/**
 * Report a wheel-card impression (directive §7.3 — «نمایش» per placement).
 * Deduped per client key so a re-render or a route change is not a new view.
 */
export function recordWheelCardView(placement: WheelPlacement, clientKey: string): boolean {
  if (clientKey.length < 8 || clientKey.length > 128) return false;
  return devRecordWheelCardView(placement, clientKey);
}

/**
 * Report that the owner opened a revealed result (directive §7.3 — «باز شدن
 * نتیجه»). Owner-only and deduped per spinId, so a refresh or a return to the
 * page never counts the same spin twice.
 */
export function recordWheelResultOpen(spinId: string, viewer: WheelViewer): boolean {
  const spin = devGetSpin(spinId);
  if (!spin || spin.ownerId !== viewer.userId) return false;
  if (spin.status !== "revealed") return false;
  return devRecordWheelReportEvent(spinId, "result_open");
}

