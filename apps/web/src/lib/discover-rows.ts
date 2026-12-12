import type { DiscoveryPlan } from "@planchie/core";
import { WORLDS, type World } from "./worlds";

/**
 * Category rails for the discover browse view (brief §8). A rail is one World
 * (the fixed set of seven), holding up to `MAX_RAIL_CARDS` plans. When a world
 * has more, `hasMore` is true and the rail renders a «مشاهده بیشتر» card that
 * links to that world's full filtered view.
 */
export const MAX_RAIL_CARDS = 10;

export interface Rail {
  world: World;
  items: DiscoveryPlan[];
  /** Full count in this world (items may be truncated to MAX_RAIL_CARDS). */
  total: number;
  hasMore: boolean;
}

/** Group ranked plans into rails in the fixed World order, dropping empty worlds. */
export function buildRails(plans: DiscoveryPlan[]): Rail[] {
  const byWorld = new Map<string, DiscoveryPlan[]>();
  for (const p of plans) {
    if (!p.world) continue;
    const arr = byWorld.get(p.world);
    if (arr) arr.push(p);
    else byWorld.set(p.world, [p]);
  }

  const rails: Rail[] = [];
  for (const w of WORLDS) {
    const items = byWorld.get(w.id);
    if (!items || items.length === 0) continue;
    rails.push({
      world: w,
      items: items.slice(0, MAX_RAIL_CARDS),
      total: items.length,
      hasMore: items.length > MAX_RAIL_CARDS,
    });
  }
  return rails;
}
