import { collectDiscoveryPlans } from "@planchie/core";
import { withPlanArtList } from "@/lib/plan-art";
import { getBreadcrumbs } from "@/lib/breadcrumbs";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { MapClient } from "./map-client";

export const metadata = { title: "روی نقشه" };
export const dynamic = "force-dynamic";

/**
 * Map — the same discovery universe as `/discover`, plotted on the real Neshan
 * map. Only plans that carry verified coordinates become markers; a plan with
 * no lat/lng is never given a fabricated pin (non-negotiable #5).
 *
 * The map itself degrades honestly: without a public map key it shows the
 * branded fallback and the list below still works, so the page is useful even
 * before the map credential is configured.
 */
export default async function MapPage() {
  const now = Date.now();
  const result = collectDiscoveryPlans({}, now);
  const items = withPlanArtList(result.items);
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

      <MapClient items={items} />
    </div>
  );
}
