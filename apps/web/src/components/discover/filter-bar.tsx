"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import type { DiscoveryFilters } from "@planchie/core";
import { DISCOVERY_DESTINATIONS } from "@planchie/core/discovery/destinations";
import { faHourLabel } from "@planchie/core/discovery/time";
import { IconCalendar, IconClock, IconCoins, IconCompass, IconLayers, IconPin } from "@/components/ui/icons";
import { t } from "@/lib/discover-copy";
import { WORLDS } from "@/lib/worlds";
import type { SheetOption } from "./filter-sheet";

/** Lazy bottom sheet — its chunk is fetched only on first open (brief §7). */
const FilterSheet = dynamic(() => import("./filter-sheet"), {
  ssr: false,
  loading: () => null,
});

type SheetKey = "when" | "date" | "hour" | "destination" | "world" | "delivery" | "price" | "sort";

const WHEN_OPTIONS: SheetOption[] = [
  { value: "now", label: t("when_now") },
  { value: "tonight", label: t("when_tonight") },
  { value: "week", label: t("when_this_week") },
  { value: "weekend", label: t("when_weekend") },
  { value: "soon", label: t("when_soon") },
];

/** D02 — explicit sort mode (default stays the transparent legacy ranking). */
const SORT_OPTIONS: SheetOption[] = [
  { value: "soonest", label: t("sort_soonest") },
  { value: "distance", label: t("sort_distance") },
  { value: "recommended", label: t("sort_recommended") },
];

const DELIVERY_OPTIONS: SheetOption[] = [
  { value: "onsite", label: t("format_in_person") },
  { value: "online", label: t("format_online") },
  { value: "hybrid", label: t("format_hybrid") },
];

const PRICE_OPTIONS: SheetOption[] = [
  { value: "free", label: t("price_free") },
  { value: "paid", label: t("price_paid") },
];

const WORLD_OPTIONS: SheetOption[] = WORLDS.map((w) => ({ value: w.id, label: w.label }));

/** SR05 — destination cities (each carries its own timezone). */
const DESTINATION_OPTIONS: SheetOption[] = DISCOVERY_DESTINATIONS.map((d) => ({
  value: d.cityFa,
  label: d.cityFa,
}));

/** SR05 — local hours 0–23 in the destination timezone. */
const HOUR_OPTIONS: SheetOption[] = Array.from({ length: 24 }, (_, h) => ({
  value: String(h),
  label: faHourLabel(h),
}));

interface FilterBarProps {
  filters: DiscoveryFilters;
  onChange: (patch: Record<string, string | null>) => void;
  /** SR05 — date options computed server-side in the destination timezone. */
  dateOptions: SheetOption[];
}

/** The current value for a sheet, mapped to the query-string key. */
function sheetConfig(
  key: SheetKey,
  dateOptions: SheetOption[],
): {
  title: string;
  options: SheetOption[];
  param: string;
} {
  switch (key) {
    case "when":
      return { title: t("filter_time"), options: WHEN_OPTIONS, param: "when" };
    case "date":
      return { title: t("filter_date"), options: dateOptions, param: "date" };
    case "hour":
      return { title: t("filter_hour"), options: HOUR_OPTIONS, param: "hour" };
    case "destination":
      return { title: t("filter_destination"), options: DESTINATION_OPTIONS, param: "destination" };
    case "world":
      return { title: t("filter_world"), options: WORLD_OPTIONS, param: "world" };
    case "delivery":
      return { title: t("filter_format"), options: DELIVERY_OPTIONS, param: "delivery" };
    case "price":
      return { title: t("filter_price"), options: PRICE_OPTIONS, param: "price" };
    case "sort":
      return { title: t("filter_sort"), options: SORT_OPTIONS, param: "sort" };
  }
}

/**
 * Minimal filter icon bar (brief §7) — replaces the always-open rows.
 * Icon buttons; each opens the lazy bottom sheet. Active filters are
 * highlighted; «پاک کردن» clears everything.
 *
 * SR05 — destination, date and hour are evaluated in the DESTINATION's
 * timezone, so a user browsing another city sees that city's local time.
 */
export function FilterBar({ filters, onChange, dateOptions }: FilterBarProps) {
  const [open, setOpen] = useState<SheetKey | null>(null);

  const active: Record<SheetKey, string | null> = {
    when: filters.when ?? null,
    date: filters.date ?? null,
    hour: filters.hour !== undefined ? String(filters.hour) : null,
    destination: filters.destination ?? null,
    world: filters.world ?? null,
    delivery: filters.deliveryMode ?? null,
    price: filters.price ?? null,
    sort: filters.sort ?? null,
  };

  const activeCount = Object.values(active).filter(Boolean).length;

  const buttons: Array<{ key: SheetKey; label: string; icon: React.ReactNode }> = [
    { key: "when", label: t("filter_time"), icon: <IconClock size={19} /> },
    { key: "date", label: t("filter_date"), icon: <IconCalendar size={19} /> },
    { key: "hour", label: t("filter_hour"), icon: <IconClock size={19} /> },
    { key: "destination", label: t("filter_destination"), icon: <IconPin size={19} /> },
    { key: "world", label: t("filter_world"), icon: <IconCompass size={19} /> },
    { key: "delivery", label: t("filter_format"), icon: <IconLayers size={19} /> },
    { key: "price", label: t("filter_price"), icon: <IconCoins size={19} /> },
    { key: "sort", label: t("filter_sort"), icon: <IconCompass size={19} /> },
  ];

  const config = open ? sheetConfig(open, dateOptions) : null;

  const select = (key: SheetKey, value: string | null) => {
    if (key === "destination") {
      // SR05 — the destination's timezone travels with it.
      const dest = value
        ? DISCOVERY_DESTINATIONS.find((d) => d.cityFa === value)
        : undefined;
      onChange({ destination: value, tz: dest?.tz ?? null });
      return;
    }
    onChange({ [config?.param ?? key]: value });
  };

  return (
    <div className="filter-icons">
      <div className="filter-icons__row" role="group" aria-label="فیلترها">
        {buttons.map((b) => (
          <button
            key={b.key}
            type="button"
            className={`filter-icon${active[b.key] ? " is-active" : ""}`}
            aria-pressed={active[b.key] !== null}
            aria-haspopup="dialog"
            onClick={() => setOpen(b.key)}
          >
            <span className="filter-icon__glyph">{b.icon}</span>
            <span className="filter-icon__label">{b.label}</span>
            {active[b.key] && <span className="filter-icon__dot" aria-hidden="true" />}
          </button>
        ))}
      </div>

      {activeCount > 0 && (
        <button
          type="button"
          className="filter-icons__clear"
          onClick={() =>
            onChange({
              when: null,
              date: null,
              hour: null,
              destination: null,
              tz: null,
              world: null,
              delivery: null,
              price: null,
              sort: null,
            })
          }
        >
          {t("clear_filters")}
          <span className="filter-icons__count">{activeCount}</span>
        </button>
      )}

      {open && config && (
        <FilterSheet
          title={config.title}
          options={config.options}
          activeValue={active[open]}
          onSelect={(value) => select(open, value)}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}
