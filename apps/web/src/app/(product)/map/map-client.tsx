"use client";

import type { DiscoveryPlan } from "@planchie/core";
import { MapExplorer } from "@/components/discover/map-explorer";

/**
 * Map client — the real map plus a synced list (D04/D05/D06).
 *
 * Delegates to the shared `MapExplorer` so `/map` and `/discover?view=map`
 * share one interaction model: three-state mobile panel, desktop list-right
 * layout, per-kind clustering, area search, geolocation only after a tap,
 * online results in their own section, and a usable list when the map fails.
 */
export function MapClient({ items, tz }: { items: DiscoveryPlan[]; tz: string }) {
  return (
    <div className="map-page">
      <MapExplorer items={items} tz={tz} height={480} origin="/map" />
    </div>
  );
}
