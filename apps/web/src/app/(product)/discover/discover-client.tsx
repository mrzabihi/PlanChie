"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import type { DiscoveryFilters, DiscoveryPlan, DiscoveryResult, SurpriseResult } from "@planchie/core";
import { DEFAULT_TZ } from "@planchie/core/discovery/time";
import { destinationByCity } from "@planchie/core/discovery/destinations";
import { IconArrowLeft, IconPin, IconSparkle } from "@/components/ui/icons";
import { SearchCard, type Suggestion } from "@/components/discover/search-card";
import { FilterBar } from "@/components/discover/filter-bar";
import { RailCard, SeeMoreCard, artFor, faTime } from "@/components/discover/rail-card";
import { NeshanMap, type NeshanMarker } from "@/components/map/neshan-map";
import type { Rail } from "@/lib/discover-rows";
import { t } from "@/lib/discover-copy";

const DELIVERY_LABEL = { onsite: "حضوری", online: "آنلاین", hybrid: "ترکیبی" } as const;

/** Vertical row card — used only for the filtered (single-list) result view. */
function RowCard({ plan, i, tz }: { plan: DiscoveryPlan; i: number; tz: string }) {
  const time = faTime(plan.startsAt, tz);
  const endTime = plan.live ? faTime(plan.endsAt, tz) : null;
  const world = plan.world ? plan.world : "تجربه";
  return (
    <Link href={`/plans/${plan.id}`} className={`exp-row${i % 2 === 1 ? " exp-row--flip" : ""}`}>
      <span className="exp-row__art">
        <Image
          src={artFor(plan, i)}
          alt=""
          width={1536}
          height={1024}
          sizes="(max-width: 760px) 88vw, 420px"
          priority={i === 0}
        />
      </span>
      <span className="exp-row__body">
        <span className="exp-row__world">
          {world}
          {plan.live && <span className="exp-row__live">زنده</span>}
        </span>
        {plan.live && endTime && (
          <span className="exp-row__live-info">طبق برنامه در حال برگزاری · تا {endTime}</span>
        )}
        <h3 className="exp-row__title">{plan.title}</h3>
        <p className="exp-row__summary">{plan.summary}</p>
        <span className="exp-row__meta">
          <span>{plan.priceModel === "free" ? "رایگان" : "پرداختی"}</span>
          <span aria-hidden="true">·</span>
          <span>{DELIVERY_LABEL[plan.deliveryMode]}</span>
          {plan.venue.venueName && (
            <>
              <span aria-hidden="true">·</span>
              <span className="exp-row__venue">
                <IconPin size={13} />
                {plan.venue.venueName}
              </span>
            </>
          )}
          {time && (
            <>
              <span aria-hidden="true">·</span>
              <span>{time}</span>
            </>
          )}
        </span>
        <span className="exp-row__cta">
          <span>دیدن پلن</span>
          <IconArrowLeft size={16} />
        </span>
      </span>
    </Link>
  );
}

export function DiscoverClient({
  result,
  rails,
  filters,
  view,
  surprise,
  hasActiveFilters,
  suggestions,
  dateOptions,
}: {
  result: DiscoveryResult;
  rails: Rail[];
  filters: DiscoveryFilters;
  view: "cards" | "map";
  surprise: SurpriseResult | null;
  hasActiveFilters: boolean;
  suggestions: Suggestion[];
  dateOptions: Array<{ value: string; label: string }>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const navigate = (patch: Record<string, string | null>) => {
    const sp = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") sp.delete(k);
      else sp.set(k, v);
    }
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const items = result.items;

  // SR05 — every clock time and the map centre follow the DESTINATION, not
  // the browser's local zone. `tz` wins when explicitly given; otherwise the
  // chosen destination city's zone; otherwise Tehran.
  const destination = destinationByCity(filters.destination);
  const tz = filters.tz ?? destination?.tz ?? DEFAULT_TZ;

  // Map markers — only plans with real coordinates (non-negotiable #5: never
  // fabricate a pin for a plan that has no verified lat/lng).
  const markers: NeshanMarker[] = items
    .filter((p) => typeof p.venue.lat === "number" && typeof p.venue.lng === "number")
    .map((p) => ({
      id: p.id,
      lat: p.venue.lat as number,
      lng: p.venue.lng as number,
      label: p.title,
    }));

  // SR05 — the map opens on the destination when one is chosen (Tehran is the
  // map's own default, so only a non-Tehran destination overrides it).
  const mapCenter: [number, number] | undefined = destination
    ? [destination.lng, destination.lat]
    : undefined;

  const activeCount =
    (filters.when ? 1 : 0) +
    (filters.date ? 1 : 0) +
    (filters.hour !== undefined ? 1 : 0) +
    (filters.destination ? 1 : 0) +
    (filters.world ? 1 : 0) +
    (filters.deliveryMode ? 1 : 0) +
    (filters.price ? 1 : 0) +
    (filters.q ? 1 : 0);

  const clearPatch = {
    when: null,
    date: null,
    hour: null,
    destination: null,
    tz: null,
    world: null,
    delivery: null,
    price: null,
    q: null,
    view: null,
  };

  const showFiltered = hasActiveFilters || view === "map";

  return (
    <div className="discover">
      <SearchCard initialQuery={filters.q ?? ""} suggestions={suggestions} />
      <FilterBar filters={filters} onChange={navigate} dateOptions={dateOptions} />

      {/* ── Filtered / map view ────────────────────────────────────── */}
      {showFiltered ? (
        <>
          <div className="result-bar">
            <div className="view-toggle" role="group" aria-label="نمای نمایش">
              <button
                type="button"
                className="view-toggle__btn"
                aria-pressed={view === "cards"}
                onClick={() => navigate({ view: view === "cards" ? null : "cards" })}
              >
                {t("view_cards")}
              </button>
              <button
                type="button"
                className="view-toggle__btn"
                aria-pressed={view === "map"}
                onClick={() => navigate({ view: "map" })}
              >
                {t("view_map")}
              </button>
            </div>
            <span className="result-bar__count">{t("results_count", { count: items.length })}</span>
            {activeCount > 0 && (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => navigate(clearPatch)}
              >
                {t("clear_filters")}
              </button>
            )}
          </div>

          {view === "map" && (
            <NeshanMap
              markers={markers}
              center={mapCenter}
              height={460}
              ariaLabel="نقشهٔ تجربه‌ها"
              fallbackNote="نمای نقشهٔ واقعی (سرویس نقشهٔ ایران) به کلید عمومی نقشه نیاز دارد و هنوز پیکربندی نشده است. تا آن موقع، نتایج همان فیلترها را به‌صورت کارتی می‌بینی، بدون هیچ نقطهٔ ساختگی."
            />
          )}

          {items.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state__icon" aria-hidden="true">
                <IconSparkle size={26} />
              </span>
              <p className="empty-state__title">تجربه‌ای پیدا نشد</p>
              <p className="empty-state__text">{t("empty_filters")}</p>
              <button
                type="button"
                className="btn btn--soft"
                onClick={() => navigate(clearPatch)}
              >
                {t("clear_filters")}
              </button>
            </div>
          ) : (
            <div className="exp-list">
              {items.map((p, i) => (
                <RowCard key={p.id} plan={p} i={i} tz={tz} />
              ))}
            </div>
          )}
        </>
      ) : (
        /* ── Browse: horizontal category rails ─────────────────────── */
        <>
          {rails.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state__icon" aria-hidden="true">
                <IconSparkle size={26} />
              </span>
              <p className="empty-state__title">تجربه‌ای پیدا نشد</p>
              <p className="empty-state__text">{t("empty_filters")}</p>
            </div>
          ) : (
            <div className="rails">
              {rails.map((rail) => (
                <section key={rail.world.id} className="rail" aria-labelledby={`rail-${rail.world.id}`}>
                  <header className="rail__header">
                    <h2 id={`rail-${rail.world.id}`} className="rail__title">
                      {rail.world.label}
                    </h2>
                    <Link href={`/discover?world=${encodeURIComponent(rail.world.id)}`} className="rail__all">
                      {t("row_all_link", { world: rail.world.label })}
                    </Link>
                  </header>
                  <div className="rail__scroll" role="list">
                    {rail.items.map((p, i) => (
                      <RailCard key={p.id} plan={p} i={i} tz={tz} />
                    ))}
                    {rail.hasMore && <SeeMoreCard worldId={rail.world.id} total={rail.total} />}
                  </div>
                </section>
              ))}
            </div>
          )}

          {/* ── Surprise ─────────────────────────────────────────────── */}
          <div className="surprise">
            {surprise?.plan ? (
              <div className="surprise__active" role="status">
                <div className="surprise__header">
                  <span className="surprise__badge">
                    <IconSparkle size={16} />
                    {t("surprise_result")}
                  </span>
                  <span className="surprise__reason">{surprise.reason_fa}</span>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => navigate({ surprise: null })}
                  >
                    بستن
                  </button>
                </div>
                <RowCard plan={surprise.plan} i={0} tz={tz} />
              </div>
            ) : (
              <button
                type="button"
                className="surprise__cta"
                onClick={() => navigate({ surprise: "1" })}
              >
                <IconSparkle size={18} />
                <span>
                  <strong>{t("surprise_title")}</strong>
                  <small>{t("surprise_sub")}</small>
                </span>
              </button>
            )}
          </div>
        </>
      )}

      {result.notice_fa && (
        <p className="sample-note2" role="note">
          {result.notice_fa}
        </p>
      )}
    </div>
  );
}
