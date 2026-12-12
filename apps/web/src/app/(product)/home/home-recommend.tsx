import type { DiscoveryPlan } from "@planchie/core";
import { NearbyCard } from "./home-card";

/**
 * «سه انتخاب امروز» — three diverse, server-ranked picks (live / tonight /
 * week). Recommendations are explainable; hard constraints are never violated.
 */
export function HomeRecommend({ items }: { items: DiscoveryPlan[] }) {
  if (items.length === 0) return null;
  return (
    <section className="recommend" aria-labelledby="rec-title">
      <div className="sec-head">
        <div>
          <span className="eyebrow">پیشنهاد</span>
          <h2 id="rec-title" className="sec-head__title">
            سه انتخاب امروز
          </h2>
          <p className="sec-head__lead">بر اساس وقت خالی و علاقه‌هایت.</p>
        </div>
      </div>
      <ol className="recommend__grid">
        {items.map((p, i) => (
          <li key={p.id} className="recommend__item">
            <span className="recommend__num" aria-hidden="true">
              {(i + 1).toLocaleString("fa-IR")}
            </span>
            <NearbyCard plan={p} />
          </li>
        ))}
      </ol>
    </section>
  );
}
