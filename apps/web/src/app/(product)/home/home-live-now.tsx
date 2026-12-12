import Link from "next/link";
import type { DiscoveryPlan } from "@planchie/core";
import { NearbyCard } from "./home-card";

/**
 * «زنده‌ها» — experiences running right now (همین حالا در تهران). A horizontal
 * rail with a live accent; honest `نمونه` badge rides on each demo card.
 */
export function HomeLiveNow({ items }: { items: DiscoveryPlan[] }) {
  if (items.length === 0) return null;
  return (
    <section className="live-now" aria-labelledby="live-title">
      <div className="sec-head">
        <div>
          <span className="eyebrow">زنده</span>
          <h2 id="live-title" className="sec-head__title">
            همین حالا در جریان
          </h2>
        </div>
        <span className="live-now__pulse" aria-hidden="true">
          <span className="live-now__dot" />
          زنده
        </span>
      </div>
      <div className="live-now__rail">
        {items.map((p) => (
          <NearbyCard key={p.id} plan={p} />
        ))}
      </div>
      <Link href="/discover?when=now" className="sec-head__more">
        همه‌ی زنده‌ها
      </Link>
    </section>
  );
}
