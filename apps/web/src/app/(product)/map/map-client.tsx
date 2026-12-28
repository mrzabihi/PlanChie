"use client";

import { useEffect } from "react";
import type { DiscoveryPlan } from "@planchie/core";
import { MapExplorer } from "@/components/discover/map-explorer";
import { trackDiscoveryEventOnce } from "@/lib/discovery-analytics";

/**
 * Map client — the real map plus a synced list (D04/D05/D06).
 *
 * Delegates to the shared `MapExplorer` so `/map` and `/discover?view=map`
 * share one interaction model: three-state mobile panel, desktop list-right
 * layout, per-kind clustering, area search, geolocation only after a tap,
 * online results in their own section, and a usable list when the map fails.
 */
export function MapClient({ items, tz }: { items: DiscoveryPlan[]; tz: string }) {
  // D04 — `/map` is its own entry origin, so it records its own view.
  useEffect(() => {
    const count = items.length;
    trackDiscoveryEventOnce("discovery_view", {
      origin: "/map",
      countBucket: count === 0 ? "0" : count <= 10 ? "1-10" : count <= 50 ? "11-50" : "50+",
    });
  }, []);

  return (
    <div className="map-page">
      <MapExplorer items={items} tz={tz} height={480} origin="/map" />
    </div>
  );
}
