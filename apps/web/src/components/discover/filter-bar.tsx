"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import type { DiscoveryFilters } from "@planchie/core";
import { IconClock, IconCoins, IconCompass, IconLayers } from "@/components/ui/icons";
import { t } from "@/lib/discover-copy";
import { WORLDS } from "@/lib/worlds";
import type { SheetOption } from "./filter-sheet";

/** Lazy bottom sheet — its chunk is fetched only on first open (brief §7). */
const FilterSheet = dynamic(() => import("./filter-sheet"), {
  ssr: false,
  loading: () => null,
});

type SheetKey = "when" | "world" | "delivery" | "price";

const WHEN_OPTIONS: SheetOption[] = [
  { value: "now", label: t("when_now") },
  { value: "tonight", label: t("when_tonight") },
  { value: "week", label: t("when_this_week") },
  { value: "soon", label: t("when_soon") },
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

interface FilterBarProps {
  filters: DiscoveryFilters;
  onChange: (patch: Record<string, string | null>) => void;
}

/** The current value for a sheet, mapped to the query-string key. */
function sheetConfig(key: SheetKey): {
  title: string;
  options: SheetOption[];
  active: string | null;
  param: string;
} {
  switch (key) {
    case "when":
      return { title: t("filter_time"), options: WHEN_OPTIONS, active: null, param: "when" };
    case "world":
      return { title: t("filter_world"), options: WORLD_OPTIONS, active: null, param: "world" };
    case "delivery":
      return { title: t("filter_format"), options: DELIVERY_OPTIONS, active: null, param: "delivery" };
    case "price":
      return { title: t("filter_price"), options: PRICE_OPTIONS, active: null, param: "price" };
  }
}

/**
 * Minimal filter icon bar (brief §7) — replaces the four always-open rows.
 * Four icon buttons; each opens the lazy bottom sheet. Active filters are
 * highlighted; «پاک کردن» clears everything.
 */
export function FilterBar({ filters, onChange }: FilterBarProps) {
  const [open, setOpen] = useState<SheetKey | null>(null);

  const active: Record<SheetKey, string | null> = {
    when: filters.when ?? null,
    world: filters.world ?? null,
    delivery: filters.deliveryMode ?? null,
    price: filters.price ?? null,
  };

  const activeCount = Object.values(active).filter(Boolean).length;

  const buttons: Array<{ key: SheetKey; label: string; icon: React.ReactNode }> = [
    { key: "when", label: t("filter_time"), icon: <IconClock size={19} /> },
    { key: "world", label: t("filter_world"), icon: <IconCompass size={19} /> },
    { key: "delivery", label: t("filter_format"), icon: <IconLayers size={19} /> },
    { key: "price", label: t("filter_price"), icon: <IconCoins size={19} /> },
  ];

  const config = open ? sheetConfig(open) : null;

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
          onClick={() => onChange({ when: null, world: null, delivery: null, price: null })}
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
          onSelect={(value) => onChange({ [config.param]: value })}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}
