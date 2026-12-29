import {
  collectDiscoveryPlans,
  collectSurprise,
  getPersonalizationForUser,
  getUserProfile,
  parseDiscoveryFilters,
} from "@planchie/core";
import { isWheelEnabled } from "@planchie/core/discovery/surprise-wheel";
import { getCurrentUser } from "@/lib/auth/current-user";
import { DEFAULT_TZ, nextDaysInTz } from "@planchie/core/discovery/time";
import { destinationByCity } from "@planchie/core/discovery/destinations";
import { DiscoverClient } from "./discover-client";
import { HeroImage } from "@/components/brand/hero-image";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { getBreadcrumbs } from "@/lib/breadcrumbs";
import { buildRails } from "@/lib/discover-rows";
import { withPlanArt, withPlanArtList } from "@/lib/plan-art";
import { t } from "@/lib/discover-copy";
import type { Suggestion } from "@/components/discover/search-card";

export const metadata = { title: "کشف تجربه‌ها" };

export const dynamic = "force-dynamic";

type Params = Record<string, string | string[] | undefined>;

function toSearchParams(p: Params): URLSearchParams {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) {
    if (v === undefined) continue;
    if (Array.isArray(v)) for (const x of v) sp.append(k, x);
    else sp.set(k, v);
  }
  return sp;
}

/**
 * Discover — guest-accessible (no signup required). Server-driven: the
 * searchParams become `DiscoveryFilters` and the readmodel runs here, so the
 * rails + filtered list are SSR and the URL is the single source of truth for
 * the shared state (filters stay when the user opens a plan and comes back).
 *
 * The map view is an honest fallback until the owner provides a server-side
 * Neshan key (non-negotiable #5: no fabricated points, no fake real map).
 */
export default async function DiscoverPage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const params = await searchParams;
  const filters = parseDiscoveryFilters(toSearchParams(params));
  const view = params.view === "map" ? "map" : "cards";
  const now = Date.now();

  // ST07 — soft preference from the signed-in account ONLY, and only when the
  // owner opted in to personalization. Never read from a shared-device cookie
  // or localStorage: a guest (or a next account on the same device) gets the
  // generic public recommendation. A preference only, never a hard filter.
  const currentUser = await getCurrentUser();
  const personalization = await getPersonalizationForUser(currentUser?.userId);
  if (personalization.consent && personalization.interests.length > 0) {
    filters.interests = personalization.interests;
  }

  // PR06 — the saved city is a soft preference too (no coordinates needed).
  // Only the signed-in owner's own profile is read; a guest gets the generic
  // public recommendation. It reorders, never filters.
  if (currentUser?.userId && !filters.city) {
    try {
      const profile = await getUserProfile(currentUser.userId);
      if (profile.cityFa) filters.city = profile.cityFa;
    } catch {
      // A profile read failure must never break discovery.
    }
  }

  // Unfiltered universe → category rails + search suggestions (browse mode).
  const all = collectDiscoveryPlans(
    { interests: filters.interests, city: filters.city },
    now,
  );
  const rails = buildRails(withPlanArtList(all.items));

  const suggestions: Suggestion[] = [];
  const seen = new Set<string>();
  for (const p of all.items) {
    if (seen.has(p.title)) continue;
    seen.add(p.title);
    suggestions.push({ id: p.id, title: p.title });
  }

  // Hard-filtered result (respects when/world/delivery/price/q).
  const rawResult = collectDiscoveryPlans(filters, now);
  const result = { ...rawResult, items: withPlanArtList(rawResult.items) };

  // Feature flag: when the wheel is turned off (policy.enabled=false or
  // emergencyStop), restore the previous static «غافلگیرم کن» path. Recorded
  // gift allocations are untouched — the flag only switches the UI path.
  const wheelEnabled = isWheelEnabled();
  const rawSurprise = !wheelEnabled && params.surprise === "1" ? collectSurprise(filters, now) : null;
  const surprise = rawSurprise
    ? { ...rawSurprise, plan: rawSurprise.plan ? withPlanArt(rawSurprise.plan) : null }
    : null;

  // D02 — the query contract's own filters also switch to the filtered view,
  // so a shared link like `/discover?sort=distance&kinds=event` shows results.
  const hasActiveFilters = !!(
    filters.world ||
    filters.when ||
    filters.date ||
    filters.hour !== undefined ||
    filters.destination ||
    filters.deliveryMode ||
    filters.price ||
    filters.q ||
    filters.sort ||
    (filters.kinds && filters.kinds.length > 0) ||
    (filters.categoryIds && filters.categoryIds.length > 0) ||
    filters.scope ||
    filters.from ||
    filters.to
  );

  // SR05 — the date filter's options are the DESTINATION's next 14 days.
  const destination = destinationByCity(filters.destination);
  const tz = filters.tz ?? destination?.tz ?? DEFAULT_TZ;
  const dateOptions = nextDaysInTz(now, tz, 14);

  const breadcrumbs = getBreadcrumbs("/discover", {});

  return (
    <div className="container">
      <Breadcrumbs items={breadcrumbs} />

      <header className="page-head page-head--with-art">
        <div className="page-head__text">
          <span className="eyebrow">کشف</span>
          <h1 className="page-head__title">{t("h1")}</h1>
          <p className="page-head__lead">{t("hero_sub")}</p>
        </div>
        <HeroImage
          concept="02-discover-experiences"
          alt="کشف هنر، طبیعت، کتاب، سینما و موسیقی"
          priority
          maxWidth={420}
          sizes="(min-width: 900px) 420px, 92vw"
          className="page-head__art"
        />
      </header>

      <DiscoverClient
        result={result}
        rails={rails}
        filters={filters}
        view={view}
        hasActiveFilters={hasActiveFilters}
        suggestions={suggestions}
        dateOptions={dateOptions}
        wheelEnabled={wheelEnabled}
        surprise={surprise}
      />
    </div>
  );
}
