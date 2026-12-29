/**
 * Weighted selection for the «غافلگیرم کن» wheel — pure, deterministic given
 * an injected randomness source, CSPRNG by default.
 *
 * Rules (directive §۴):
 *  - The server is the sole selector. The browser never decides the winner.
 *  - Type is chosen first among positive-weight available types, then an item
 *    inside that type. Two independent draws.
 *  - Item weight = base × priority multiplier × interest multiplier ×
 *    freshness multiplier, in scaled integer units (no floating point drift).
 *  - A zero multiplier removes the item for this spin.
 *  - With ≥2 same-type options, the immediately preceding result of that type
 *    is temporarily excluded. With one option, a repeat is possible and
 *    explicitly declared.
 *  - Uniform integer in [0, sum of weights); the first item whose cumulative
 *    sum exceeds the draw wins.
 */

import type { WheelResultType, WheelTypeShares } from "./types";

/** Scale for type weights (percent × 100) so renormalization stays precise. */
export const TYPE_SCALE = 10_000;

/** Interest multiplier in integer units: 1.0 → 100, 1.5 → 150. */
export const INTEREST_UNITS = { none: 100, match: 150 } as const;

/** Freshness multiplier in integer units: 1.0 → 100. */
export const FRESHNESS_UNITS = 100;

/** Base weight in integer units. */
export const BASE_UNITS = 100;

export interface WeightedItem {
  id: string;
  /** 1..5 admin priority multiplier. */
  priority: number;
  /** True when the item matches a registered interest (soft, 1.5×). */
  interestMatch: boolean;
  /** Freshness multiplier in integer units (default 100 = 1.0×). */
  freshnessUnits?: number;
}

/**
 * Item weight in scaled integer units:
 *   base(100) × priority(1..5) × interest(100|150) × freshness(100) / 10_000
 * = priority × interestUnits × freshnessUnits / 100
 *
 * For priority 3,1,1 with no interest/freshness boost → 300,100,100 → 60/20/20.
 */
export function itemWeight(item: WeightedItem): number {
  const freshness = item.freshnessUnits ?? FRESHNESS_UNITS;
  const interest = item.interestMatch ? INTEREST_UNITS.match : INTEREST_UNITS.none;
  const raw = (BASE_UNITS * item.priority * interest * freshness) / 10_000;
  return Math.max(0, Math.round(raw));
}

/** A uniform integer in [0, maxExclusive) from the platform CSPRNG. */
export function secureRandomInt(maxExclusive: number): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
    throw new Error("maxExclusive must be a positive integer");
  }
  if (maxExclusive === 1) return 0;
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== "function") {
    throw new Error("CSPRNG unavailable");
  }
  const range = 0x1_0000_0000; // 2^32
  const limit = Math.floor(range / maxExclusive) * maxExclusive;
  const buf = new Uint32Array(1);
  let x = 0;
  do {
    cryptoObj.getRandomValues(buf);
    x = buf[0]!;
  } while (x >= limit);
  return x % maxExclusive;
}

export type RandomInt = (maxExclusive: number) => number;

/**
 * Pick one item from a weighted list using a uniform draw in [0, sum).
 * Returns null when the list is empty or every weight is zero.
 */
export function pickWeighted<T extends { weight: number }>(
  items: T[],
  randomInt: RandomInt = secureRandomInt,
): T | null {
  let total = 0;
  for (const it of items) {
    if (it.weight > 0) total += it.weight;
  }
  if (total <= 0) return null;
  const draw = randomInt(total);
  let cumulative = 0;
  for (const it of items) {
    if (it.weight <= 0) continue;
    cumulative += it.weight;
    if (cumulative > draw) return it;
  }
  // Unreachable when draw < total, but keep a safe fallback.
  return items[items.length - 1] ?? null;
}

export interface TypeWeightInput {
  configured: WheelTypeShares;
  planAvailable: boolean;
  groupAvailable: boolean;
  giftAvailable: boolean;
}

/**
 * Effective type weights (scaled integers summing to TYPE_SCALE).
 *
 *  - Gift share is independent: when gift is unavailable its share is zero and
 *    the content shares renormalize (70:25 → 70/95, 25/95).
 *  - When a content type is unavailable its share redistributes among the
 *    other CONTENT types only (gift keeps its 5%: no group → plan 95 + gift 5).
 *  - When no content type is available the wheel cannot spin (caller checks).
 */
export function effectiveTypeWeights(input: TypeWeightInput): WheelTypeShares {
  const { configured, planAvailable, groupAvailable, giftAvailable } = input;
  const giftUnits = giftAvailable ? Math.max(0, configured.gift) * 100 : 0;
  const contentUnits = TYPE_SCALE - giftUnits;

  const planShare = Math.max(0, configured.plan);
  const groupShare = Math.max(0, configured.group);
  const contentConfigured = planShare + groupShare;

  let planUnits = 0;
  let groupUnits = 0;
  if (planAvailable && groupAvailable) {
    if (contentConfigured > 0) {
      planUnits = Math.round((contentUnits * planShare) / contentConfigured);
    } else {
      // Degenerate config: split evenly so the wheel still works.
      planUnits = Math.round(contentUnits / 2);
    }
    groupUnits = contentUnits - planUnits;
  } else if (planAvailable) {
    planUnits = contentUnits;
  } else if (groupAvailable) {
    groupUnits = contentUnits;
  }

  return { plan: planUnits, group: groupUnits, gift: giftUnits };
}

export interface TypeDrawResult {
  type: WheelResultType | null;
  weights: WheelTypeShares;
}

/** Draw the result type from the effective type weights. */
export function drawType(
  weights: WheelTypeShares,
  randomInt: RandomInt = secureRandomInt,
): WheelResultType | null {
  const entries: { type: WheelResultType; weight: number }[] = [
    { type: "plan", weight: weights.plan },
    { type: "group", weight: weights.group },
    { type: "gift", weight: weights.gift },
  ];
  const picked = pickWeighted(entries, randomInt);
  return picked ? picked.type : null;
}

/**
 * Exclude the immediately preceding result of a type when there are at least
 * two options. With a single option the repeat is allowed (and declared).
 */
export function excludePrevious<T extends { id: string }>(
  pool: T[],
  previousId: string | null,
): { pool: T[]; repeated: boolean } {
  if (pool.length <= 1) {
    return { pool, repeated: pool.length === 1 && pool[0]!.id === previousId };
  }
  if (previousId === null) return { pool, repeated: false };
  const filtered = pool.filter((p) => p.id !== previousId);
  if (filtered.length === 0) return { pool, repeated: true };
  return { pool: filtered, repeated: false };
}

/** Conditional probability of each item inside a type (for the simulator). */
export function conditionalProbabilities<T extends { id: string; weight: number }>(
  items: T[],
): { id: string; probability: number }[] {
  const total = items.reduce((sum, it) => sum + Math.max(0, it.weight), 0);
  if (total <= 0) return items.map((it) => ({ id: it.id, probability: 0 }));
  return items.map((it) => ({
    id: it.id,
    probability: Math.max(0, it.weight) / total,
  }));
}
