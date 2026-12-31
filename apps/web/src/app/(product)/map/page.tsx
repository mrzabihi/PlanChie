import { collectDiscoveryPlans, parseDiscoveryFilters } from "@planchie/core";
import { DEFAULT_TZ } from "@planchie/core/discovery/time";
import { destinationByCity } from "@planchie/core/discovery/destinations";
import { withPlanArtList } from "@/lib/plan-art";
import { getBreadcrumbs } from "@/lib/breadcrumbs";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { MapClient } from "./map-client";

export const metadata = { title: "روی نقشه" };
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
 * Map — the same discovery universe as `/discover`, plotted on the real Neshan
 * map. Only plans that carry verified coordinates become markers; a plan with
 * no lat/lng is never given a fabricated pin (non-negotiable #5).
 *
 * D01/G-05 — `/map` and `/discover?view=map` share ONE search state: the same
 * `parseDiscoveryFilters` contract reads the URL here, so a filter carried
 * from home (category + date + city) lands on the same result set on both
 * surfaces.
 *
 * The map itself degrades honestly: without a public map key it shows the
 * branded fallback and the list below still works, so the page is useful even
 * before the map credential is configured.
 */
export default async function MapPage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const params = await searchParams;
  const filters = parseDiscoveryFilters(toSearchParams(params));
  const now = Date.now();
  const result = collectDiscoveryPlans(filters, now);
  const items = withPlanArtList(result.items);
  const destination = destinationByCity(filters.destination);
  const tz = filters.tz ?? destination?.tz ?? DEFAULT_TZ;
  const breadcrumbs = getBreadcrumbs("/map");

  return (
    <div className="container">
      <Breadcrumbs items={breadcrumbs} />
      <header className="page-head">
        <div className="page-head__text">
          <span className="eyebrow">کشف</span>
          <h1 className="page-head__title">روی نقشه</h1>
          <p className="page-head__lead">
            تجربه‌های اطرافت را روی نقشه ببین و نزدیک‌ترین‌ها را انتخاب کن
          </p>
        </div>
      </header>

      <MapClient items={items} tz={tz} />
    </div>
  );
}
