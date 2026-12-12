import Link from "next/link";
import { WEATHER_DESTINATIONS } from "@planchie/core";
import { IconArrowLeft, IconPin } from "@/components/ui/icons";

/**
 * «هوای مقصدها» — the 12-destination weather card (Map §4 entry-point).
 *
 * The city list and coordinates are well-known geographic facts. The weather
 * VALUES themselves are fetched live from Open-Meteo, which needs the owner's
 * explicit approval to contact an external service (non-negotiable #14 + the
 * no-external-contact rule). Until then this card renders an honest "no live
 * data" state — it never invents a temperature — and the «پلن‌های اینجا»
 * action is fully wired to the discovery radius filter.
 */

const RADIUS_KM = 20;

export function HomeWeather() {
  return (
    <section className="weather" aria-labelledby="weather-title">
      <div className="sec-head">
        <div>
          <span className="eyebrow">مقصد</span>
          <h2 id="weather-title" className="sec-head__title">
            هوای مقصدها
          </h2>
          <p className="sec-head__lead">از تهران تا جزیره؛ ببین کجا بروی و آن‌جا چه خبر است.</p>
        </div>
      </div>

      <p className="weather__note" role="note">
        دمای زنده نیازمند اتصال به Open-Meteo است — هنوز فعال نشده، پس عددی نمایش نمی‌دهیم.
      </p>

      <div className="weather__rail" role="list" aria-label="مقصدهای آب‌وهوا">
        {WEATHER_DESTINATIONS.map((d) => (
          <Link
            key={d.id}
            role="listitem"
            href={`/discover?lat=${d.lat}&lng=${d.lng}&radiusKm=${RADIUS_KM}`}
            className="weather__card"
          >
            <span className="weather__city">
              <IconPin size={14} />
              {d.cityFa}
            </span>
            <span className="weather__region">{d.regionFa}</span>
            <span className="weather__status">دادهٔ زنده در انتظار تأیید</span>
            <span className="weather__cta">
              پلن‌های اینجا
              <IconArrowLeft size={15} />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
