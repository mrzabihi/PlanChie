import type { DiscoveryPlan, ViewerRelation } from "@planchie/core";
import {
  buildDecisionCard,
  priceLabelFor,
} from "@planchie/core/discovery/decision-card";
import { displayKey } from "@planchie/core/discovery/map";

/**
 * D07 — the decision-card fields for a discovery record.
 *
 * Renders the card's priority fields (kind, nearest session, neighbourhood,
 * price + unit, capacity status, valid distance) from the pure
 * `buildDecisionCard` rule so the UI can never disagree with the tested
 * mapping. Time and price come from the SAME session.
 *
 * This is a server-safe presentational component: it renders text only, so it
 * can sit inside a link card without nesting interactive elements.
 */
export function DecisionCardMeta({
  plan,
  relation = "guest",
}: {
  plan: DiscoveryPlan;
  relation?: ViewerRelation;
}) {
  const session = {
    occurrenceId: plan.occurrenceId ?? null,
    startsAt: plan.startsAt,
    endsAt: plan.endsAt,
    priceModel: plan.priceModel,
    priceKnown: plan.priceKnown !== false,
  };
  const card = buildDecisionCard({
    plan,
    displayKey: displayKey(plan),
    session,
    relation,
    distanceKm: plan.distanceKm ?? null,
  });

  return (
    <span className="decision-meta">
      <span className="decision-meta__price">{card.priceLabel}</span>
      {card.priceUnit && <span className="decision-meta__unit">{card.priceUnit}</span>}
      <span aria-hidden="true">·</span>
      <span className="decision-meta__capacity">{card.capacityStatus}</span>
      {card.neighborhood && (
        <>
          <span aria-hidden="true">·</span>
          <span className="decision-meta__neighborhood">{card.neighborhood}</span>
        </>
      )}
      {card.distanceKm !== null && (
        <>
          <span aria-hidden="true">·</span>
          <span className="decision-meta__distance">
            {card.distanceKm.toLocaleString("fa-IR", { maximumFractionDigits: 1 })} کیلومتر
          </span>
        </>
      )}
    </span>
  );
}

/** D07 — the price label for one session (unknown price is never «رایگان»). */
export function sessionPriceLabel(plan: DiscoveryPlan): string {
  return priceLabelFor({
    priceModel: plan.priceModel,
    priceKnown: plan.priceKnown !== false,
  });
}
