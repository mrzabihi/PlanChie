"use client";

import Link from "next/link";
import type { DiscoveryPlan } from "@planchie/core";
import { NeshanMap, type NeshanMarker } from "@/components/map/neshan-map";
import { IconPin } from "@/components/ui/icons";
import { faTime } from "@/components/discover/rail-card";

/**
 * Map client — the real map plus a synced list.
 *
 * Markers come only from plans with verified coordinates. The list below is
 * the same set, so a user without a configured map key still gets a usable
 * "nearby" view. Selecting a marker is not required to reach a plan: every row
 * is a real link.
 */
export function MapClient({ items }: { items: DiscoveryPlan[] }) {
  const located = items.filter(
    (p) => typeof p.venue.lat === "number" && typeof p.venue.lng === "number",
  );

  const markers: NeshanMarker[] = located.map((p) => ({
    id: p.id,
    lat: p.venue.lat as number,
    lng: p.venue.lng as number,
    label: p.title,
  }));

  return (
    <div className="map-page">
      <NeshanMap
        markers={markers}
        height={480}
        ariaLabel="نقشهٔ تجربه‌ها"
        fallbackNote="نمای نقشهٔ واقعی به کلید عمومی نقشه نیاز دارد و هنوز پیکربندی نشده است؛ تا آن موقع، فهرست پایین همین تجربه‌ها را نشان می‌دهد، بدون هیچ نقطهٔ ساختگی"
      />

      {located.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state__icon" aria-hidden="true">
            <IconPin size={26} />
          </span>
          <h2 className="empty-state__title">تجربه‌ای با موقعیت مشخص نیست</h2>
          <p className="empty-state__text">
            وقتی تجربه‌ای با آدرس دقیق منتشر شود، روی نقشه هم دیده می‌شود
          </p>
          <Link href="/discover" className="btn btn--sm">
            کشف تجربه‌ها
          </Link>
        </div>
      ) : (
        <div className="plan-rows map-page__list">
          {located.map((p) => {
            const time = faTime(p.startsAt);
            return (
              <Link key={p.id} href={`/plans/${p.id}`} className="plan-row">
                <div>
                  <h2 className="plan-row__title">{p.title}</h2>
                  <div className="plan-row__meta">
                    {p.venue.venueName && (
                      <span className="exp-row__venue">
                        <IconPin size={13} />
                        {p.venue.venueName}
                      </span>
                    )}
                    {p.venue.city && <span>{p.venue.city}</span>}
                    {time && <span>{time}</span>}
                    <span>{p.priceModel === "free" ? "رایگان" : "پرداختی"}</span>
                  </div>
                </div>
                <span className="plan-row__status" data-status="published">
                  {p.live ? "زنده" : "پیش‌رو"}
                </span>
                <span className="plan-row__arrow" aria-hidden="true">
                  ←
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
