import Link from "next/link";
import { collectDiscoveryPlans, type DiscoveryPlan } from "@planchie/core";
import { DEFAULT_TZ, dayKeyInTz } from "@planchie/core/discovery/time";
import { StickerImage } from "@/components/sticker";
import { IconArrowLeft } from "@/components/ui/icons";
import { NEARBY_STICKERS, stickerPath } from "@/lib/sticker-assets";
import { withPlanArtList } from "@/lib/plan-art";
import { faNum, NearbyCard } from "./home-card";

/**
 * Time buckets (TD-03): each links into discovery with a `when` filter.
 * Sticker paths resolve through the registry by semantic id (Phase 4) so a
 * re-sync of the 448-sticker set can never leave a dangling path.
 */
const BUCKETS = [
  { key: "now", label: "الان", stickerId: NEARBY_STICKERS.now },
  { key: "tonight", label: "امشب", stickerId: NEARBY_STICKERS.tonight },
  { key: "week", label: "این هفته", stickerId: NEARBY_STICKERS.week },
  { key: "soon", label: "به‌زودی", stickerId: NEARBY_STICKERS.soon },
  { key: "weekend", label: "آخر هفته", stickerId: NEARBY_STICKERS.weekend },
] as const;

export function HomeNearby({ now }: { now: number }) {
  const all = collectDiscoveryPlans({}, now);
  const counts = all.counts;
  const tonight = withPlanArtList(collectDiscoveryPlans({ when: "tonight" }, now).items);
  const weekAndBeyond: DiscoveryPlan[] = withPlanArtList([
    ...collectDiscoveryPlans({ when: "week" }, now).items,
    ...collectDiscoveryPlans({ when: "soon" }, now).items,
  ]);
  // D01 — «امروز» is the destination-local day (Tehran), not the browser's.
  const todayKey = dayKeyInTz(now, DEFAULT_TZ);

  return (
    <section className="nearby" aria-labelledby="nearby-title">
      {/* Decorative, non-interactive city backdrop — the plans happen here. */}
      <div className="nearby__backdrop" aria-hidden="true">
        <StickerImage src={stickerPath(NEARBY_STICKERS.city) ?? ""} alt="" size={300} />
      </div>

      <div className="nearby__head">
        <div className="nearby__head-copy">
          <span className="eyebrow eyebrow--live">
            <span className="eyebrow__dot" aria-hidden="true" />
            همین دور و بر
          </span>
          <h2 id="nearby-title" className="nearby__title">
            الان چه خبره؟
          </h2>
          <p className="nearby__lead">نزدیک تو، همین حالا یا کمی بعد</p>
        </div>
      </div>

      {/* Map CTA — a full-width, location-aware banner. */}
      <Link href="/discover?view=map" className="nearby__map">
        <span className="nearby__map-art" aria-hidden="true">
          <StickerImage src={stickerPath(NEARBY_STICKERS.map) ?? ""} alt="" size={64} />
          <span className="nearby__map-pin" aria-hidden="true" />
        </span>
        <span className="nearby__map-copy">
          <span className="nearby__map-label">روی نقشه ببین</span>
          <span className="nearby__map-hint">تجربه‌های اطرافت</span>
        </span>
        <span className="nearby__map-route" aria-hidden="true">
          <span className="nearby__map-dot" />
          <span className="nearby__map-dash" />
          <span className="nearby__map-dot nearby__map-dot--end" />
        </span>
        <span className="nearby__map-cta" aria-hidden="true">
          <IconArrowLeft className="nearby__map-arrow" />
        </span>
      </Link>

      {/* D01 — quick shortcuts: today, weekend, near me. Each carries the
          same shared search state into /discover (date / when / map view). */}
      <div className="nearby__shortcuts" role="group" aria-label="میان‌برهای کشف">
        <Link className="nearby__shortcut" href={`/discover?date=${todayKey}`}>
          <span className="nearby__shortcut-art" aria-hidden="true">
            <StickerImage src={stickerPath(NEARBY_STICKERS.now) ?? ""} alt="" size={36} />
          </span>
          <span>امروز</span>
        </Link>
        <Link className="nearby__shortcut" href="/discover?when=weekend">
          <span className="nearby__shortcut-art" aria-hidden="true">
            <StickerImage src={stickerPath(NEARBY_STICKERS.weekend) ?? ""} alt="" size={36} />
          </span>
          <span>آخر هفته</span>
        </Link>
        <Link className="nearby__shortcut" href="/discover?view=map&near=1">
          <span className="nearby__shortcut-art" aria-hidden="true">
            <StickerImage src={stickerPath(NEARBY_STICKERS.near) ?? ""} alt="" size={36} />
          </span>
          <span>نزدیک من</span>
        </Link>
      </div>

      <div className="nearby__buckets" role="group" aria-label="بازه زمانی">
        {BUCKETS.map((b) => (
          <Link
            key={b.key}
            className="nearby__bucket"
            href={`/discover?when=${b.key}`}
            data-time={b.key}
          >
            <span className="nearby__bucket-art" aria-hidden="true">
              <StickerImage src={stickerPath(b.stickerId) ?? ""} alt="" size={56} />
            </span>
            <span className="nearby__bucket-copy">
              <span className="nearby__bucket-count">{faNum(counts[b.key] ?? 0)}</span>
              <span className="nearby__bucket-label">{b.label}</span>
            </span>
            <span className="nearby__bucket-tick" aria-hidden="true">
              <IconArrowLeft size={14} />
            </span>
          </Link>
        ))}
      </div>

      <p className="sample-note2">داده‌ی نمونه‌ی توسعه، تجربه‌های واقعی هنوز منتشر نشده‌اند</p>

      {tonight.length > 0 && (
        <div className="nearby__rail">
          <h3 className="nearby__rail-title">امشب</h3>
          <div className="nearby__grid">
            {tonight.map((p) => (
              <NearbyCard key={p.id} plan={p} />
            ))}
          </div>
        </div>
      )}

      {weekAndBeyond.length > 0 && (
        <div className="nearby__rail">
          <h3 className="nearby__rail-title">این هفته و بعد</h3>
          <div className="nearby__grid">
            {weekAndBeyond.map((p) => (
              <NearbyCard key={p.id} plan={p} />
            ))}
          </div>
        </div>
      )}

      <Link className="nearby__more" href="/discover">
        همه تجربه‌ها
        <IconArrowLeft />
      </Link>
    </section>
  );
}
