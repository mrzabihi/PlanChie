/**
 * Admin usecases for «مدیریت گردونهٔ غافلگیرم کن» (directive §۶).
 *
 *  - General settings (enable, window, shares, caps, attempt limits,
 *    freshness, emergency stop) — validated, versioned, audited.
 *  - Content priorities (plan/group multiplier 1..5, start/end, reason,
 *    pause, reset to base) — overlapping rules for one item are rejected.
 *  - Gift campaigns linked to real discount codes (stock, budget, caps).
 *  - Simulator (no real sales/code/quota/analytics records).
 *  - Reports keyed by unique spinId (re-opening is not a new spin).
 *
 * A report-reader admin has no write right; every write records the allowed
 * role, version, time, admin, reason and before/after value.
 */

import { Errors } from "@planchie/shared";
import { devAppendAudit, devGetCampaign, devGetPriority, devGetSpin, devGetWheelPolicy, devInsertCampaign, devInsertPriority, devListAllocations, devListAudit, devListCampaigns, devListPriorities, devListSpins, devSetWheelPolicy, devUpdateCampaign, devUpdatePriority, devWheelCardViews, devWheelId, devWheelReportEvents } from "./dev-store";
import { eligibleGroups, eligiblePlans, wheelUniverse } from "./eligibility";
import { validatePolicy } from "./policy";
import { conditionalProbabilities, effectiveTypeWeights, itemWeight } from "./selection";
import type {
  WheelAuditEntry,
  WheelGiftCampaign,
  WheelPolicy,
  WheelPriorityRule,
  WheelReport,
  WheelResultType,
  WheelSimulationInput,
  WheelSimulationResult,
  WheelTypeShares,
} from "./types";
import type { DiscoveryFilters } from "../types";

export interface AdminActor {
  adminId: string;
  role: string;
  /** True when the actor may write (not a report-reader). */
  canWrite: boolean;
}

function assertCanWrite(actor: AdminActor): void {
  if (!actor.canWrite) {
    throw Errors.forbidden();
  }
}

function audit(
  actor: AdminActor,
  action: string,
  entity: string,
  entityId: string | null,
  reason: string | null,
  before: unknown,
  after: unknown,
  version: number,
): WheelAuditEntry {
  return devAppendAudit({
    id: devWheelId("aud"),
    at: new Date().toISOString(),
    adminId: actor.adminId,
    adminRole: actor.role,
    action,
    entity,
    entityId,
    reason,
    before,
    after,
    version,
  });
}

// ── General settings ──────────────────────────────────────────────────────

export function getWheelPolicy(): WheelPolicy {
  return devGetWheelPolicy();
}

export interface UpdatePolicyInput {
  enabled?: boolean;
  emergencyStop?: boolean;
  placements?: Partial<WheelPolicy["placements"]>;
  design?: WheelPolicy["design"];
  windowStartHour?: number;
  windowEndHour?: number;
  typeShares?: WheelTypeShares;
  giftCaps?: Partial<WheelPolicy["giftCaps"]>;
  attemptLimits?: Partial<WheelPolicy["attemptLimits"]>;
  freshnessWindowHours?: number;
  /** §7.3 — experimental switch: allow imported sample records (labelled «نمونه»). */
  includeSamples?: boolean;
  reason?: string | null;
}

export function updateWheelPolicy(
  actor: AdminActor,
  input: UpdatePolicyInput,
): WheelPolicy {
  assertCanWrite(actor);
  const before = devGetWheelPolicy();
  const next: WheelPolicy = {
    ...before,
    ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
    ...(input.emergencyStop !== undefined ? { emergencyStop: input.emergencyStop } : {}),
    ...(input.placements !== undefined
      ? { placements: { ...before.placements, ...input.placements } }
      : {}),
    ...(input.design !== undefined ? { design: input.design } : {}),
    ...(input.windowStartHour !== undefined ? { windowStartHour: input.windowStartHour } : {}),
    ...(input.windowEndHour !== undefined ? { windowEndHour: input.windowEndHour } : {}),
    ...(input.typeShares !== undefined ? { typeShares: { ...input.typeShares } } : {}),
    ...(input.giftCaps !== undefined ? { giftCaps: { ...before.giftCaps, ...input.giftCaps } } : {}),
    ...(input.attemptLimits !== undefined
      ? { attemptLimits: { ...before.attemptLimits, ...input.attemptLimits } }
      : {}),
    ...(input.freshnessWindowHours !== undefined
      ? { freshnessWindowHours: input.freshnessWindowHours }
      : {}),
    ...(input.includeSamples !== undefined ? { includeSamples: input.includeSamples } : {}),
    version: before.version + 1,
    updatedAt: new Date().toISOString(),
    updatedBy: actor.adminId,
    reason: input.reason ?? null,
  };
  const validation = validatePolicy(next);
  if (!validation.ok) {
    throw Errors.invalid(validation.errors[0] ?? "تنظیمات گردونه نامعتبر است");
  }
  devSetWheelPolicy(next);
  audit(actor, "policy.update", "policy", null, input.reason ?? null, before, next, next.version);
  return next;
}

/**
 * Preview a policy change without saving it (directive §7.3 — «پیش‌نمایش بدون
 * مصرف»). Validates exactly like a save and returns the would-be policy plus
 * the validation errors, but writes nothing and consumes no quota.
 */
export function previewWheelPolicy(input: UpdatePolicyInput): {
  ok: boolean;
  errors: string[];
  policy: WheelPolicy;
} {
  const before = devGetWheelPolicy();
  const next: WheelPolicy = {
    ...before,
    ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
    ...(input.emergencyStop !== undefined ? { emergencyStop: input.emergencyStop } : {}),
    ...(input.placements !== undefined
      ? { placements: { ...before.placements, ...input.placements } }
      : {}),
    ...(input.design !== undefined ? { design: input.design } : {}),
    ...(input.windowStartHour !== undefined ? { windowStartHour: input.windowStartHour } : {}),
    ...(input.windowEndHour !== undefined ? { windowEndHour: input.windowEndHour } : {}),
    ...(input.typeShares !== undefined ? { typeShares: { ...input.typeShares } } : {}),
    ...(input.giftCaps !== undefined ? { giftCaps: { ...before.giftCaps, ...input.giftCaps } } : {}),
    ...(input.attemptLimits !== undefined
      ? { attemptLimits: { ...before.attemptLimits, ...input.attemptLimits } }
      : {}),
    ...(input.freshnessWindowHours !== undefined
      ? { freshnessWindowHours: input.freshnessWindowHours }
      : {}),
    ...(input.includeSamples !== undefined ? { includeSamples: input.includeSamples } : {}),
    version: before.version + 1,
    updatedAt: new Date().toISOString(),
    updatedBy: null,
    reason: input.reason ?? null,
  };
  const validation = validatePolicy(next);
  return { ok: validation.ok, errors: validation.errors, policy: next };
}

/** Saved policy versions, newest first (from the audit trail). */
export function listPolicyVersions(): Array<{
  version: number;
  at: string;
  adminId: string;
  reason: string | null;
}> {
  return devListAudit()
    .filter((a) => a.action === "policy.update" || a.action === "policy.rollback")
    .map((a) => ({
      version: a.version,
      at: a.at,
      adminId: a.adminId,
      reason: a.reason,
    }))
    .sort((a, b) => b.version - a.version);
}

/**
 * Roll the policy back to a previously saved version (directive §7.3 —
 * «بازگشت به نسخهٔ قبلی»). The restored policy is written as a NEW version
 * (never rewrites history) and audited with the actor and reason.
 */
export function rollbackWheelPolicy(
  actor: AdminActor,
  toVersion: number,
  reason: string | null,
): WheelPolicy {
  assertCanWrite(actor);
  const current = devGetWheelPolicy();
  if (toVersion === current.version) {
    throw Errors.invalid("این همان نسخهٔ فعلی است");
  }
  const entry = devListAudit().find(
    (a) =>
      (a.action === "policy.update" || a.action === "policy.rollback") &&
      a.version === toVersion &&
      a.after !== null &&
      typeof a.after === "object",
  );
  if (!entry) throw Errors.notFound("نسخهٔ سیاست");
  const restored = entry.after as WheelPolicy;
  const next: WheelPolicy = {
    ...restored,
    version: current.version + 1,
    updatedAt: new Date().toISOString(),
    updatedBy: actor.adminId,
    reason: reason ?? `بازگشت به نسخهٔ ${toVersion}`,
  };
  const validation = validatePolicy(next);
  if (!validation.ok) {
    throw Errors.invalid(validation.errors[0] ?? "نسخهٔ انتخاب‌شده معتبر نیست");
  }
  devSetWheelPolicy(next);
  audit(actor, "policy.rollback", "policy", null, next.reason, current, next, next.version);
  return next;
}

/** Real plans and groups the admin can pick for a priority rule. */
export function wheelPickerOptions(now: number): {
  plans: Array<{ id: string; title: string; status: string | null; city: string | null }>;
  groups: Array<{ id: string; name: string; handle: string }>;
} {
  const includeSamples = devGetWheelPolicy().includeSamples;
  const plans = wheelUniverse(now)
    .filter((p) => includeSamples || !p.demo)
    .map((p) => ({
      id: p.id,
      title: p.title,
      status: p.status ?? null,
      city: p.venue?.city ?? null,
    }));
  const groups = eligibleGroups({}, null, now, includeSamples).map((g) => ({
    id: g.id,
    name: g.name,
    handle: g.handle,
  }));
  return { plans, groups };
}

// ── Content priorities ────────────────────────────────────────────────────

export interface UpsertPriorityInput {
  id?: string;
  itemType: "plan" | "group";
  itemId: string;
  multiplier: number;
  startsAt?: string | null;
  endsAt?: string | null;
  reason?: string | null;
  paused?: boolean;
}

function overlaps(
  a: { startsAt: string | null; endsAt: string | null },
  b: { startsAt: string | null; endsAt: string | null },
): boolean {
  const aStart = a.startsAt ? Date.parse(a.startsAt) : -Infinity;
  const aEnd = a.endsAt ? Date.parse(a.endsAt) : Infinity;
  const bStart = b.startsAt ? Date.parse(b.startsAt) : -Infinity;
  const bEnd = b.endsAt ? Date.parse(b.endsAt) : Infinity;
  return aStart < bEnd && bStart < aEnd;
}

export function listPriorities(): WheelPriorityRule[] {
  return devListPriorities();
}

export function upsertPriority(
  actor: AdminActor,
  input: UpsertPriorityInput,
): WheelPriorityRule {
  assertCanWrite(actor);
  if (!Number.isInteger(input.multiplier) || input.multiplier < 1 || input.multiplier > 5) {
    throw Errors.invalid("ضریب اولویت باید عدد صحیح بین ۱ تا ۵ باشد");
  }
  if (input.startsAt && input.endsAt && Date.parse(input.startsAt) >= Date.parse(input.endsAt)) {
    throw Errors.invalid("زمان پایان باید بعد از زمان شروع باشد");
  }
  const existing = input.id ? devGetPriority(input.id) : null;
  if (input.id && !existing) throw Errors.notFound("اولویت");

  // Overlapping rules for the same item are not saved without resolution.
  const candidate = {
    startsAt: input.startsAt ?? null,
    endsAt: input.endsAt ?? null,
  };
  for (const rule of devListPriorities()) {
    if (rule.id === input.id) continue;
    if (rule.itemType !== input.itemType || rule.itemId !== input.itemId) continue;
    if (overlaps(rule, candidate)) {
      throw Errors.invalid(
        "برای این آیتم یک اولویت هم‌پوشان وجود دارد؛ ابتدا آن را اصلاح یا حذف کن",
      );
    }
  }

  const now = new Date().toISOString();
  if (existing) {
    const next = devUpdatePriority(existing.id, {
      multiplier: input.multiplier,
      startsAt: candidate.startsAt,
      endsAt: candidate.endsAt,
      reason: input.reason ?? null,
      paused: input.paused ?? false,
      updatedAt: now,
      updatedBy: actor.adminId,
    });
    if (!next) throw Errors.notFound("اولویت");
    audit(actor, "priority.update", "priority", next.id, input.reason ?? null, existing, next, 1);
    return next;
  }

  const rule: WheelPriorityRule = {
    id: devWheelId("pri"),
    itemType: input.itemType,
    itemId: input.itemId,
    multiplier: input.multiplier,
    startsAt: candidate.startsAt,
    endsAt: candidate.endsAt,
    reason: input.reason ?? null,
    paused: input.paused ?? false,
    createdAt: now,
    updatedAt: now,
    updatedBy: actor.adminId,
  };
  devInsertPriority(rule);
  audit(actor, "priority.create", "priority", rule.id, input.reason ?? null, null, rule, 1);
  return rule;
}

export function pausePriority(actor: AdminActor, id: string, paused: boolean): WheelPriorityRule {
  assertCanWrite(actor);
  const existing = devGetPriority(id);
  if (!existing) throw Errors.notFound("اولویت");
  const next = devUpdatePriority(id, {
    paused,
    updatedAt: new Date().toISOString(),
    updatedBy: actor.adminId,
  });
  if (!next) throw Errors.notFound("اولویت");
  audit(actor, paused ? "priority.pause" : "priority.resume", "priority", id, null, existing, next, 1);
  return next;
}

/** Reset a priority to base weight (multiplier 1). */
export function resetPriority(actor: AdminActor, id: string): WheelPriorityRule {
  assertCanWrite(actor);
  const existing = devGetPriority(id);
  if (!existing) throw Errors.notFound("اولویت");
  const next = devUpdatePriority(id, {
    multiplier: 1,
    paused: false,
    updatedAt: new Date().toISOString(),
    updatedBy: actor.adminId,
  });
  if (!next) throw Errors.notFound("اولویت");
  audit(actor, "priority.reset", "priority", id, null, existing, next, 1);
  return next;
}

/** Effective status of a priority rule at `now`. */
export function priorityEffectiveStatus(
  rule: WheelPriorityRule,
  now: number,
): "active" | "paused" | "scheduled" | "expired" {
  if (rule.paused) return "paused";
  if (rule.startsAt !== null && Date.parse(rule.startsAt) > now) return "scheduled";
  if (rule.endsAt !== null && Date.parse(rule.endsAt) < now) return "expired";
  return "active";
}

// ── Gift campaigns ────────────────────────────────────────────────────────

export interface UpsertCampaignInput {
  id?: string;
  title: string;
  kind: "percent" | "amount";
  value: number;
  maxDiscount?: number | null;
  minPurchase?: number;
  allowedServices?: string[];
  expiresAt?: string | null;
  stock: number;
  budgetTotal: number;
  budgetCost: number;
  perUserCap: number;
  dailyCap: number;
  status?: "active" | "paused" | "ended";
  discountCodeId?: string | null;
  codes?: string[];
}

export function listCampaigns(): WheelGiftCampaign[] {
  return devListCampaigns();
}

export function upsertCampaign(
  actor: AdminActor,
  input: UpsertCampaignInput,
): WheelGiftCampaign {
  assertCanWrite(actor);
  if (!input.title.trim()) throw Errors.invalid("عنوان کمپین هدیه لازم است");
  if (input.kind === "percent" && (input.value < 1 || input.value > 100)) {
    throw Errors.invalid("درصد هدیه باید بین ۱ تا ۱۰۰ باشد");
  }
  if (input.kind === "amount" && input.value <= 0) {
    throw Errors.invalid("مبلغ هدیه باید مثبت باشد");
  }
  if (input.stock < 0 || input.budgetTotal < 0 || input.budgetCost < 0) {
    throw Errors.invalid("موجودی و بودجه نمی‌توانند منفی باشند");
  }
  const existing = input.id ? devGetCampaign(input.id) : null;
  if (input.id && !existing) throw Errors.notFound("کمپین هدیه");
  const now = new Date().toISOString();
  if (existing) {
    const next = devUpdateCampaign(existing.id, {
      title: input.title,
      kind: input.kind,
      value: input.value,
      maxDiscount: input.maxDiscount ?? null,
      minPurchase: input.minPurchase ?? 0,
      allowedServices: input.allowedServices ?? [],
      expiresAt: input.expiresAt ?? null,
      stock: input.stock,
      budgetTotal: input.budgetTotal,
      budgetCost: input.budgetCost,
      perUserCap: input.perUserCap,
      dailyCap: input.dailyCap,
      status: input.status ?? existing.status,
      discountCodeId: input.discountCodeId ?? existing.discountCodeId,
      codes: input.codes ?? existing.codes,
      updatedAt: now,
    });
    if (!next) throw Errors.notFound("کمپین هدیه");
    audit(actor, "campaign.update", "campaign", next.id, null, existing, next, 1);
    return next;
  }
  const campaign: WheelGiftCampaign = {
    id: devWheelId("cmp"),
    title: input.title,
    kind: input.kind,
    value: input.value,
    maxDiscount: input.maxDiscount ?? null,
    minPurchase: input.minPurchase ?? 0,
    allowedServices: input.allowedServices ?? [],
    expiresAt: input.expiresAt ?? null,
    stock: input.stock,
    remainingStock: input.stock,
    budgetTotal: input.budgetTotal,
    budgetUsed: 0,
    budgetCost: input.budgetCost,
    perUserCap: input.perUserCap,
    dailyCap: input.dailyCap,
    status: input.status ?? "paused",
    discountCodeId: input.discountCodeId ?? null,
    codes: input.codes ?? [],
    createdAt: now,
    updatedAt: now,
  };
  devInsertCampaign(campaign);
  audit(actor, "campaign.create", "campaign", campaign.id, null, null, campaign, 1);
  return campaign;
}

// ── Simulator ─────────────────────────────────────────────────────────────

/**
 * Simulate the wheel for a chosen city/filter/fabricated profile. Uses the
 * real eligibility + weights but writes NO real sales/code/quota/analytics
 * records.
 */
export function simulateWheel(input: WheelSimulationInput, now: number): WheelSimulationResult {
  const policy = devGetWheelPolicy();
  const filters: DiscoveryFilters = {
    destination: input.city ?? undefined,
    when: input.filters.when as DiscoveryFilters["when"],
    world: input.filters.world,
    price: input.filters.price as DiscoveryFilters["price"],
    deliveryMode: input.filters.deliveryMode as DiscoveryFilters["deliveryMode"],
    kinds: input.filters.kinds as DiscoveryFilters["kinds"],
    interests: input.profile.interests,
  };
  const plans = eligiblePlans(filters, now, policy.includeSamples);
  const groups = eligibleGroups(filters, null, now, policy.includeSamples);
  // §7.3 — while the experimental sample switch is on, no real gift code is
  // allocated, so the simulator must not count gifts as available either.
  const giftAvailable =
    !policy.includeSamples &&
    input.profile.authenticated &&
    devListCampaigns().some((c) => c.status === "active" && c.remainingStock > 0);
  const typeWeights = effectiveTypeWeights({
    configured: policy.typeShares,
    planAvailable: plans.length > 0,
    groupAvailable: groups.length > 0,
    giftAvailable,
  });

  const planWeights = plans.map((p) => ({
    id: p.id,
    label: p.title,
    weight: itemWeight({
      id: p.id,
      priority: 1,
      interestMatch: p.world !== null && input.profile.interests.includes(p.world),
    }),
  }));
  const groupWeights = groups.map((g) => ({
    id: g.id,
    label: g.name,
    weight: itemWeight({ id: g.id, priority: 1, interestMatch: false }),
  }));

  const planCond = conditionalProbabilities(planWeights);
  const groupCond = conditionalProbabilities(groupWeights);

  const conditional: WheelSimulationResult["conditional"] = {
    plan: planWeights.map((p, i) => ({
      itemId: p.id,
      label: p.label,
      probability: planCond[i]?.probability ?? 0,
      excludedReason: null,
    })),
    group: groupWeights.map((g, i) => ({
      itemId: g.id,
      label: g.label,
      probability: groupCond[i]?.probability ?? 0,
      excludedReason: null,
    })),
    gift: [],
  };

  const final: WheelSimulationResult["final"] = [];
  for (const p of conditional.plan) {
    final.push({
      itemId: p.itemId,
      label: p.label,
      type: "plan",
      probability: (typeWeights.plan / 10_000) * p.probability,
    });
  }
  for (const g of conditional.group) {
    final.push({
      itemId: g.itemId,
      label: g.label,
      type: "group",
      probability: (typeWeights.group / 10_000) * g.probability,
    });
  }
  if (giftAvailable) {
    final.push({
      itemId: "gift",
      label: "هدیه",
      type: "gift",
      probability: typeWeights.gift / 10_000,
    });
  }

  return {
    typeWeights,
    conditional,
    final,
    excluded: [],
    totalEligible: plans.length + groups.length + (giftAvailable ? 1 : 0),
  };
}

// ── Reports ───────────────────────────────────────────────────────────────

export function getWheelReport(): WheelReport {
  const spins = devListSpins();
  const events = devWheelReportEvents();
  const count = (name: string) => {
    let n = 0;
    for (const set of events.values()) if (set.has(name)) n += 1;
    return n;
  };
  const byType: Record<WheelResultType, number> = { plan: 0, group: 0, gift: 0 };
  for (const s of spins) {
    if (s.status === "revealed" && s.resultType) byType[s.resultType] += 1;
  }
  const byPlacement: WheelReport["byPlacement"] = {
    home: { views: 0, starts: 0, reveals: 0, resultOpens: 0, signups: 0, giftConsumptions: 0, errors: 0 },
    discover: { views: 0, starts: 0, reveals: 0, resultOpens: 0, signups: 0, giftConsumptions: 0, errors: 0 },
  };
  // Card views are keyed `${placement}:${clientKey}` — attribute per placement.
  for (const key of devWheelCardViews()) {
    const placement = key.startsWith("home:") ? "home" : key.startsWith("discover:") ? "discover" : null;
    if (placement) byPlacement[placement].views += 1;
  }
  const spinPlacement = new Map<string, "home" | "discover">();
  for (const s of spins) {
    const bucket = byPlacement[s.placement] ?? byPlacement.discover;
    spinPlacement.set(s.id, s.placement);
    bucket.starts += 1;
    if (s.status === "revealed") bucket.reveals += 1;
    if (s.status === "failed") bucket.errors += 1;
  }
  // Result opens are deduped per spinId — attribute to the spin's placement.
  for (const [spinId, set] of events) {
    if (!set.has("result_open")) continue;
    const placement = spinPlacement.get(spinId);
    if (placement) byPlacement[placement].resultOpens += 1;
  }
  // Signups: no signup-attribution link exists yet (a spin is created before
  // the visitor signs up), so this stays 0 rather than being fabricated.
  // When a signup carries the originating spinId, attribute it here.
  const allocations = devListAllocations();
  for (const a of allocations) {
    if (a.status !== "consumed") continue;
    const placement = spinPlacement.get(a.spinId);
    if (placement) byPlacement[placement].giftConsumptions += 1;
  }
  const owners = new Set(spins.map((s) => s.ownerId).filter((o): o is string => o !== null));
  const repeatOwners = new Set<string>();
  for (const o of owners) {
    if (spins.filter((s) => s.ownerId === o).length > 1) repeatOwners.add(o);
  }
  return {
    cardViews: devWheelCardViews().size + count("card_view"),
    starts: spins.length,
    reveals: spins.filter((s) => s.status === "revealed").length,
    resultOpens: count("result_open"),
    saves: count("save"),
    joins: count("join"),
    bookings: count("booking"),
    giftAllocations: allocations.length,
    giftConsumptions: allocations.filter((a) => a.status === "consumed").length,
    repeatRate: owners.size > 0 ? repeatOwners.size / owners.size : 0,
    errors: spins.filter((s) => s.status === "failed").length,
    byType,
    byPlacement,
  };
}

export function listAudit(): WheelAuditEntry[] {
  return devListAudit();
}

export function getSpinForAdmin(spinId: string) {
  return devGetSpin(spinId);
}

export { wheelUniverse };
