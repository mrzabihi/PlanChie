/**
 * "غافلگیرم کن" — deterministic, rule-based, explainable curation.
 *
 * Non-negotiable #6/#10: hard constraints are never violated, and AI never
 * invents facts — this is NOT an ML recommender. It feeds the SAME hard
 * filters (world/price/delivery/when/location) into the existing ranking
 * readmodel and then applies transparent "surprise" rules inside that pool.
 * Every pick ships with a human-readable Persian reason, and the same inputs
 * yield the same pick within a day (seeded rotation), so it is reproducible.
 */

import { filterAndRank } from "./readmodel";
import type { DiscoveryFilters, DiscoveryPlan } from "./types";

export interface SurpriseResult {
  plan: DiscoveryPlan | null;
  reason_fa: string | null;
}

/** Stable daily seed so the surprise changes day-to-day but never mid-session. */
export function surpriseSeed(now: number, filters: DiscoveryFilters): number {
  const day = Math.floor(now / 86_400_000);
  let h = day;
  if (filters.world) {
    for (let i = 0; i < filters.world.length; i += 1) {
      h = (h * 31 + filters.world.charCodeAt(i)) | 0;
    }
  }
  // Interests are soft preferences, but they still participate in the seed so
  // the day's pick stays stable/reproducible for the same liked worlds.
  for (const world of filters.interests ?? []) {
    if (!world) continue;
    for (let i = 0; i < world.length; i += 1) {
      h = (h * 31 + world.charCodeAt(i)) | 0;
    }
  }
  return Math.abs(h);
}

export function surpriseMe(
  universe: DiscoveryPlan[],
  filters: DiscoveryFilters,
  now: number,
  seed = surpriseSeed(now, filters),
): SurpriseResult {
  const pool = filterAndRank(universe, filters, now);
  if (pool.length === 0) return { plan: null, reason_fa: null };

  // 1) Something happening right now always wins.
  const live = pool.find((p) => p.live === true);
  if (live) {
    return { plan: live, reason_fa: "چون همین حالا در جریان است و هنوز جا دارد" };
  }

  // 2) Interest bias — among the top few (skipping the obvious #1), prefer a
  //    world the user actually likes. Soft only: it never filters anything out.
  const interests = (filters.interests ?? []).filter(Boolean);
  const shortlist = pool.slice(1, Math.min(pool.length, 4));
  if (interests.length > 0) {
    const liked = shortlist.filter((p) => p.world !== null && interests.includes(p.world));
    if (liked.length > 0) {
      const pick = liked[seed % liked.length]!;
      return { plan: pick, reason_fa: `چون به جهانِ «${pick.world}» علاقه داری` };
    }
  }

  // 3) Skip the obvious #1 and rotate among the next few — a real surprise.
  if (shortlist.length > 0) {
    return {
      plan: shortlist[seed % shortlist.length]!,
      reason_fa: "چون همیشه اولین انتخاب درست نیست. این یکی را امتحان کن.",
    };
  }

  return { plan: pool[0]!, reason_fa: "چون با فیلترهایت هماهنگ است" };
}
