/**
 * «غافلگیرم کن» — server-authoritative weighted wheel (owner directive
 * 2026-12-28, PlanChie_SIMO_Surprise_Wheel_FA.txt).
 *
 * The server is the sole selector. The browser never decides the winner, never
 * sends a winner id/weight/value, and never substitutes a local result. This
 * module holds the pure types shared by the core usecase, the API routes, the
 * web UI and the admin panel.
 */

import type { DiscoveryPlan } from "../types";

export type WheelResultType = "plan" | "group" | "gift";

export interface WheelTypeShares {
  plan: number;
  group: number;
  gift: number;
}

export interface WheelGiftCaps {
  /** Max gifts one account may receive across all campaigns. */
  perUser: number;
  /** Max gifts one account may receive from a single campaign. */
  perCampaign: number;
  /** Max gifts allocated per calendar day (Tehran). */
  daily: number;
  /** Max gifts allocated in total across all campaigns. */
  total: number;
}

export interface WheelAttemptLimits {
  /** Max spins per account per Tehran day. */
  perUserPerDay: number;
  /** Minimum seconds between two spins of the same account. */
  cooldownSeconds: number;
}

/** Where the wheel is mounted. Placement affects appearance + analytics only. */
export type WheelPlacement = "home" | "discover";

/** Visual design variant: 12 segments (illustrated) or 8 segments (bold icons). */
export type WheelDesign = "twelve" | "eight";

export interface WheelPlacements {
  home: boolean;
  discover: boolean;
}

export interface WheelPolicy {
  version: number;
  enabled: boolean;
  /** Emergency stop key — when true the wheel is off regardless of `enabled`. */
  emergencyStop: boolean;
  /** Independent per-placement enable switches (directive §7.3). */
  placements: WheelPlacements;
  /** Visual design variant (directive §7.1 — default 12 segments). */
  design: WheelDesign;
  /** Tehran local hour window [start, end) in which spinning is allowed. */
  windowStartHour: number;
  windowEndHour: number;
  tz: string;
  /** Type shares (percent, sum 100). Gift share is independent and capped. */
  typeShares: WheelTypeShares;
  giftCaps: WheelGiftCaps;
  attemptLimits: WheelAttemptLimits;
  /** Freshness policy window in hours (multiplier stays 1 by default). */
  freshnessWindowHours: number;
  /**
   * Experimental switch (directive §7.3): when true, imported sample records
   * (demo plans / fixture groups) may be selected by the wheel and MUST carry
   * the explicit «نمونه» label. Default false — samples are never selectable
   * in a normal spin. A demo spin never allocates a real gift code.
   */
  includeSamples: boolean;
  /** Standard animation length — fixed at 5000ms by the directive. */
  animationMs: number;
  updatedAt: string;
  updatedBy: string | null;
  reason: string | null;
}

/** Non-sensitive filter summary stored on a spin (never raw search text). */
export interface WheelFilterSummary {
  city: string | null;
  when: string | null;
  date: string | null;
  world: string | null;
  price: string | null;
  deliveryMode: string | null;
  kinds: string[];
  hasQuery: boolean;
  interests: string[];
}

export interface WheelGroup {
  id: string;
  name: string;
  description: string | null;
  topic: string | null;
  joinPolicy: string;
  priceModel: "free" | "paid";
  price: number | null;
  artChoice: { kind: string; id?: number | null } | null;
  handle: string;
  /**
   * True when this group is an imported sample fixture (channel `sourceKey`
   * set). The UI MUST show the «نمونه» badge and the wheel only selects it
   * behind the experimental switch (directive §7.3).
   */
  demo: boolean;
}

export interface WheelGift {
  allocationId: string;
  campaignId: string;
  title: string;
  kind: "percent" | "amount";
  value: number;
  maxDiscount: number | null;
  minPurchase: number;
  allowedServices: string[];
  expiresAt: string | null;
  /** The real code the user can copy. Never consumed on copy/view. */
  code: string;
}

export type WheelResultPayload =
  | { type: "plan"; plan: DiscoveryPlan; reason_fa: string }
  | { type: "group"; group: WheelGroup; reason_fa: string }
  | { type: "gift"; gift: WheelGift; reason_fa: string };

export type SpinStatus = "pending" | "revealed" | "failed";

export interface SpinRecord {
  id: string;
  ownerId: string | null;
  idempotencyKey: string;
  policyVersion: number;
  filterSummary: WheelFilterSummary;
  /** Which surface started the spin (appearance + analytics only). */
  placement: WheelPlacement;
  startedAt: number;
  revealAt: number;
  status: SpinStatus;
  resultType: WheelResultType | null;
  resultRef: string | null;
  resultPayload: WheelResultPayload | null;
  replacementReason: string | null;
  failureReason: string | null;
  createdAt: number;
}

export interface WheelAvailability {
  status: "ready" | "disabled" | "closed" | "limited" | "empty";
  canSpin: boolean;
  reason_fa: string | null;
  nextAttemptAt: string | null;
  availableTypes: WheelResultType[];
  giftAvailable: boolean;
  giftRequiresLogin: boolean;
  policyVersion: number;
  animationMs: number;
  /** Visual design variant the client should render (directive §7.1). */
  design: WheelDesign;
  /** Effective type weights after renormalization (scaled integers). */
  typeWeights: WheelTypeShares;
}

export interface SpinStartResponse {
  spinId: string;
  status: "pending";
  startedAt: string;
  revealAt: string;
  remainingMs: number;
  animationMs: number;
}

export interface SpinRevealResponse {
  spinId: string;
  status: "pending" | "revealed" | "failed";
  revealAt: string;
  remainingMs: number;
  result: WheelResultPayload | null;
  failureReason: string | null;
  replacementReason: string | null;
}

/** Admin priority rule for a plan or group. */
export interface WheelPriorityRule {
  id: string;
  itemType: "plan" | "group";
  itemId: string;
  /** 1..5 — base weight multiplier. */
  multiplier: number;
  startsAt: string | null;
  endsAt: string | null;
  reason: string | null;
  paused: boolean;
  createdAt: string;
  updatedAt: string;
  updatedBy: string | null;
}

/** A gift campaign linked to a real discount code (reuses the discount engine). */
export interface WheelGiftCampaign {
  id: string;
  title: string;
  kind: "percent" | "amount";
  value: number;
  maxDiscount: number | null;
  minPurchase: number;
  allowedServices: string[];
  expiresAt: string | null;
  stock: number;
  remainingStock: number;
  budgetTotal: number;
  budgetUsed: number;
  /** Budget reserved per allocation (max committed cost for percent). */
  budgetCost: number;
  perUserCap: number;
  dailyCap: number;
  status: "active" | "paused" | "ended";
  /** The real discount code template this campaign allocates from. */
  discountCodeId: string | null;
  /** Pre-generated code pool (never shown in a public table). */
  codes: string[];
  createdAt: string;
  updatedAt: string;
}

export interface WheelGiftAllocation {
  id: string;
  campaignId: string;
  userId: string;
  code: string;
  spinId: string;
  status: "allocated" | "consumed" | "expired";
  allocatedAt: number;
  consumedAt: number | null;
  expiresAt: number | null;
}

export interface WheelAuditEntry {
  id: string;
  at: string;
  adminId: string;
  adminRole: string;
  action: string;
  entity: string;
  entityId: string | null;
  reason: string | null;
  before: unknown;
  after: unknown;
  version: number;
}

export interface WheelPlacementMetrics {
  /** Card impressions (deduped per placement + client key). */
  views: number;
  starts: number;
  /** Unique revealed spins (a spin is counted once, never per re-open). */
  reveals: number;
  /** Result opens (deduped per spinId). */
  resultOpens: number;
  /** Signups attributed to a spin of this placement. */
  signups: number;
  /** Gift allocations consumed from a spin of this placement. */
  giftConsumptions: number;
  errors: number;
}

export interface WheelReport {
  cardViews: number;
  starts: number;
  reveals: number;
  resultOpens: number;
  saves: number;
  joins: number;
  bookings: number;
  giftAllocations: number;
  giftConsumptions: number;
  repeatRate: number;
  errors: number;
  byType: Record<WheelResultType, number>;
  /** Per-placement breakdown (directive §7.3 — home vs discover). */
  byPlacement: Record<WheelPlacement, WheelPlacementMetrics>;
}

export interface WheelSimulationInput {
  city: string | null;
  filters: {
    when?: string;
    world?: string;
    price?: string;
    deliveryMode?: string;
    kinds?: string[];
  };
  profile: {
    interests: string[];
    authenticated: boolean;
  };
}

export interface WheelSimulationResult {
  typeWeights: WheelTypeShares;
  /** Conditional probability inside each type (item id -> probability). */
  conditional: Record<WheelResultType, { itemId: string; label: string; probability: number; excludedReason: string | null }[]>;
  /** Final probability per item (type weight × conditional). */
  final: { itemId: string; label: string; type: WheelResultType; probability: number }[];
  excluded: { itemId: string; label: string; reason: string }[];
  totalEligible: number;
}
