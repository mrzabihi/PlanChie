"use client";

import { useEffect, useState } from "react";
import type { DiscoveryPlan } from "@planchie/core";
import { confidentialLocationView } from "@planchie/core/discovery/access";

/**
 * D06 — a discoverable plan with a confidential (time-gated) location shows
 * only the permitted coarse bounds plus an explanation of when the exact
 * location is revealed. The exact point is never rendered before reveal.
 *
 * `now` is read after mount so the server and client never disagree on the
 * reveal instant (no hydration mismatch).
 */
export function ConfidentialLocationNote({ plan }: { plan: DiscoveryPlan }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
  }, []);

  if (now === null) return null;
  if (!plan.venue.addressRevealAt) return null;

  const view = confidentialLocationView({
    lat: plan.venue.lat,
    lng: plan.venue.lng,
    revealAt: plan.venue.addressRevealAt,
    startsAt: plan.startsAt,
    now,
  });

  // Revealed: the exact location is visible, so no confidential note is needed.
  if (view.bounds && view.bounds.radiusM === 0) return null;

  return (
    <span className="confidential-note" role="note">
      <span className="confidential-note__text">{view.revealNote}</span>
      {view.bounds && (
        <span className="confidential-note__bounds">
          محدودهٔ تقریبی: شعاع {view.bounds.radiusM.toLocaleString("fa-IR")} متر
        </span>
      )}
    </span>
  );
}
