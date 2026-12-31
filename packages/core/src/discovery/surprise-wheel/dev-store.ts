/**
 * In-memory store for the «غافلگیرم کن» wheel — LOCAL DEVELOPMENT (no DB).
 *
 * Mirrors the plan/discount dev-stores: active only when `isDevNoDbMode()`.
 * Production uses the real tables (migration 0053) whose unique indexes are
 * the authoritative concurrency backstop. This store reproduces the same
 * invariants (one spin per idempotency key, one allocation per spin, stock
 * decrement, budget reservation) so the race is testable locally.
 */

import { isDevNoDbMode } from "../../dev-mode";
import { DEFAULT_POLICY } from "./policy";
import type {
  SpinRecord,
  WheelAuditEntry,
  WheelGiftAllocation,
  WheelGiftCampaign,
  WheelPolicy,
  WheelPriorityRule,
} from "./types";

interface WheelDevStore {
  policy: WheelPolicy;
  spins: Map<string, SpinRecord>;
  byIdempotency: Map<string, string>;
  priorities: Map<string, WheelPriorityRule>;
  campaigns: Map<string, WheelGiftCampaign>;
  allocations: Map<string, WheelGiftAllocation>;
  bySpin: Map<string, string>;
  audit: WheelAuditEntry[];
  /** Report counters keyed by spinId (re-opening is not a new spin). */
  reportEvents: Map<string, Set<string>>;
  /** Card impressions per placement (no spin exists yet at view time). */
  cardViews: Set<string>;
}

const globalForWheel = globalThis as unknown as {
  __planchieSurpriseWheelDevStore?: WheelDevStore;
};

function store(): WheelDevStore {
  if (!globalForWheel.__planchieSurpriseWheelDevStore) {
    globalForWheel.__planchieSurpriseWheelDevStore = {
      policy: { ...DEFAULT_POLICY, typeShares: { ...DEFAULT_POLICY.typeShares } },
      spins: new Map(),
      byIdempotency: new Map(),
      priorities: new Map(),
      campaigns: new Map(),
      allocations: new Map(),
      bySpin: new Map(),
      audit: [],
      reportEvents: new Map(),
      cardViews: new Set(),
    };
  }
  // HMR-safe backfill: a long-running dev process may hold a store created
  // before a field was added (e.g. cardViews), so fill any missing field
  // instead of crashing on the first read.
  const s = globalForWheel.__planchieSurpriseWheelDevStore;
  s.spins ??= new Map();
  s.byIdempotency ??= new Map();
  s.priorities ??= new Map();
  s.campaigns ??= new Map();
  s.allocations ??= new Map();
  s.bySpin ??= new Map();
  s.audit ??= [];
  s.reportEvents ??= new Map();
  s.cardViews ??= new Set();
  // HMR-safe backfill for the §7.3 experimental sample switch (default off).
  if (typeof s.policy.includeSamples !== "boolean") {
    s.policy = { ...s.policy, includeSamples: false };
  }
  return s;
}

export function isWheelDevMode(): boolean {
  return isDevNoDbMode();
}

function devId(prefix: string): string {
  return `${prefix}_${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`}`;
}

// ── Policy ────────────────────────────────────────────────────────────────

export function devGetWheelPolicy(): WheelPolicy {
  return store().policy;
}

export function devSetWheelPolicy(policy: WheelPolicy): WheelPolicy {
  store().policy = policy;
  return policy;
}

// ── Spins ─────────────────────────────────────────────────────────────────

export function devGetSpin(id: string): SpinRecord | null {
  return store().spins.get(id) ?? null;
}

export function devGetSpinByIdempotency(key: string): SpinRecord | null {
  const id = store().byIdempotency.get(key);
  return id ? (store().spins.get(id) ?? null) : null;
}

/** Insert a spin. Returns null when the idempotency key already exists. */
export function devInsertSpin(spin: SpinRecord): SpinRecord | null {
  const s = store();
  if (s.byIdempotency.has(spin.idempotencyKey)) return null;
  s.spins.set(spin.id, spin);
  s.byIdempotency.set(spin.idempotencyKey, spin.id);
  return spin;
}

export function devUpdateSpin(id: string, patch: Partial<SpinRecord>): SpinRecord | null {
  const s = store();
  const existing = s.spins.get(id);
  if (!existing) return null;
  const next = { ...existing, ...patch };
  s.spins.set(id, next);
  return next;
}

export function devListSpinsByOwner(ownerId: string): SpinRecord[] {
  return [...store().spins.values()]
    .filter((s) => s.ownerId === ownerId)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function devListSpins(): SpinRecord[] {
  return [...store().spins.values()].sort((a, b) => b.createdAt - a.createdAt);
}

/** The most recent revealed spin for an owner (last-result recovery). */
export function devLastRevealedSpin(ownerId: string): SpinRecord | null {
  const list = devListSpinsByOwner(ownerId).filter((s) => s.status === "revealed");
  return list[0] ?? null;
}

/** The most recent revealed spin of a given type for an owner. */
export function devLastRevealedSpinOfType(
  ownerId: string,
  type: SpinRecord["resultType"],
): SpinRecord | null {
  const list = devListSpinsByOwner(ownerId).filter(
    (s) => s.status === "revealed" && s.resultType === type,
  );
  return list[0] ?? null;
}

// ── Priorities ────────────────────────────────────────────────────────────

export function devListPriorities(): WheelPriorityRule[] {
  return [...store().priorities.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function devGetPriority(id: string): WheelPriorityRule | null {
  return store().priorities.get(id) ?? null;
}

export function devInsertPriority(rule: WheelPriorityRule): WheelPriorityRule {
  store().priorities.set(rule.id, rule);
  return rule;
}

export function devUpdatePriority(
  id: string,
  patch: Partial<WheelPriorityRule>,
): WheelPriorityRule | null {
  const s = store();
  const existing = s.priorities.get(id);
  if (!existing) return null;
  const next = { ...existing, ...patch };
  s.priorities.set(id, next);
  return next;
}

export function devDeletePriority(id: string): boolean {
  return store().priorities.delete(id);
}

// ── Gift campaigns ────────────────────────────────────────────────────────

export function devListCampaigns(): WheelGiftCampaign[] {
  return [...store().campaigns.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function devGetCampaign(id: string): WheelGiftCampaign | null {
  return store().campaigns.get(id) ?? null;
}

export function devInsertCampaign(c: WheelGiftCampaign): WheelGiftCampaign {
  store().campaigns.set(c.id, c);
  return c;
}

export function devUpdateCampaign(
  id: string,
  patch: Partial<WheelGiftCampaign>,
): WheelGiftCampaign | null {
  const s = store();
  const existing = s.campaigns.get(id);
  if (!existing) return null;
  const next = { ...existing, ...patch };
  s.campaigns.set(id, next);
  return next;
}

// ── Allocations ───────────────────────────────────────────────────────────

export function devGetAllocation(id: string): WheelGiftAllocation | null {
  return store().allocations.get(id) ?? null;
}

export function devGetAllocationBySpin(spinId: string): WheelGiftAllocation | null {
  const id = store().bySpin.get(spinId);
  return id ? (store().allocations.get(id) ?? null) : null;
}

export function devListAllocationsByUser(userId: string): WheelGiftAllocation[] {
  return [...store().allocations.values()]
    .filter((a) => a.userId === userId)
    .sort((a, b) => b.allocatedAt - a.allocatedAt);
}

export function devListAllocations(): WheelGiftAllocation[] {
  return [...store().allocations.values()].sort((a, b) => b.allocatedAt - a.allocatedAt);
}

/**
 * Atomically allocate a gift: one allocation per spin, stock decrement, budget
 * reservation. Returns null when the spin already has an allocation or stock
 * is exhausted — reproducing the DB unique index + conditional update.
 */
export function devAllocateGift(
  allocation: WheelGiftAllocation,
  campaignId: string,
  cost: number,
): WheelGiftAllocation | null {
  const s = store();
  if (s.bySpin.has(allocation.spinId)) return null;
  const campaign = s.campaigns.get(campaignId);
  if (!campaign) return null;
  if (campaign.remainingStock <= 0) return null;
  if (campaign.budgetUsed + cost > campaign.budgetTotal) return null;
  s.allocations.set(allocation.id, allocation);
  s.bySpin.set(allocation.spinId, allocation.id);
  s.campaigns.set(campaignId, {
    ...campaign,
    remainingStock: campaign.remainingStock - 1,
    budgetUsed: campaign.budgetUsed + cost,
  });
  return allocation;
}

export function devConsumeAllocation(id: string, now: number): WheelGiftAllocation | null {
  const s = store();
  const existing = s.allocations.get(id);
  if (!existing) return null;
  if (existing.status !== "allocated") return null;
  if (existing.expiresAt !== null && existing.expiresAt < now) return null;
  const next: WheelGiftAllocation = { ...existing, status: "consumed", consumedAt: now };
  s.allocations.set(id, next);
  return next;
}

// ── Audit ─────────────────────────────────────────────────────────────────

export function devAppendAudit(entry: WheelAuditEntry): WheelAuditEntry {
  store().audit.push(entry);
  return entry;
}

export function devListAudit(): WheelAuditEntry[] {
  return [...store().audit].sort((a, b) => b.at.localeCompare(a.at));
}

// ── Report events ─────────────────────────────────────────────────────────

/** Record a report event for a spin (deduped per spinId + event name). */
export function devRecordWheelReportEvent(spinId: string, event: string): boolean {
  const s = store();
  let set = s.reportEvents.get(spinId);
  if (!set) {
    set = new Set();
    s.reportEvents.set(spinId, set);
  }
  if (set.has(event)) return false;
  set.add(event);
  return true;
}

export function devWheelReportEvents(): Map<string, Set<string>> {
  return store().reportEvents;
}

/** Count a wheel-card impression for a placement (deduped per client key). */
export function devRecordWheelCardView(placement: string, clientKey: string): boolean {
  const s = store();
  const key = `${placement}:${clientKey}`;
  if (s.cardViews.has(key)) return false;
  s.cardViews.add(key);
  return true;
}

export function devWheelCardViews(): Set<string> {
  return store().cardViews;
}

// ── Test helper ───────────────────────────────────────────────────────────

export function devResetSurpriseWheel(): void {
  const s = store();
  s.policy = { ...DEFAULT_POLICY, typeShares: { ...DEFAULT_POLICY.typeShares } };
  s.spins.clear();
  s.byIdempotency.clear();
  s.priorities.clear();
  s.campaigns.clear();
  s.allocations.clear();
  s.bySpin.clear();
  s.audit.length = 0;
  s.reportEvents.clear();
  s.cardViews.clear();
}

export { devId as devWheelId };
