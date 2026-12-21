/**
 * RG02 — resolve a plan's persisted sticker choice to a public URL on the
 * SERVER, so client components receive a plain string (`artSrc`) instead of
 * bundling the 261 KB sticker index into the browser.
 *
 * The discovery read-model (`@planchie/core`) carries the serialisable
 * `artChoice`; this module is the web-layer bridge to the sticker registry.
 * A missing/unknown id resolves to `null` and the caller falls back to world
 * art — a broken file never blocks a form or a card.
 */
import type { DiscoveryPlan } from "@planchie/core";
import { stickerPath } from "./sticker-assets";

/**
 * Public URL for a persisted art choice, or null when it is not a sticker.
 * Accepts `unknown` because `ChannelSummary.artChoice` is stored as jsonb.
 */
export function artChoiceSrc(artChoice: unknown): string | null {
  if (
    artChoice &&
    typeof artChoice === "object" &&
    (artChoice as { kind?: unknown }).kind === "sticker" &&
    typeof (artChoice as { id?: unknown }).id === "number"
  ) {
    return stickerPath((artChoice as { id: number }).id);
  }
  return null;
}

/** Alias kept for the discovery read-model call sites. */
export const planArtSrc = artChoiceSrc;

/** Attach the server-resolved `artSrc` to a discovery plan. */
export function withPlanArt(plan: DiscoveryPlan): DiscoveryPlan {
  return { ...plan, artSrc: planArtSrc(plan.artChoice) };
}

/** Attach `artSrc` to every plan in a list. */
export function withPlanArtList(plans: DiscoveryPlan[]): DiscoveryPlan[] {
  return plans.map(withPlanArt);
}
