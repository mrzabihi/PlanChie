"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { WORLDS } from "@/lib/worlds";
import { PUBLIC_SAMPLE_PLANS, DELIVERY_LABEL, type SamplePlan } from "@/lib/sample-plans";
import { IconArrowLeft, IconSearch, IconSparkle } from "@/components/ui/icons";

/** Transparent clay plates, cycled across results. */
const ART = [
  "/brand/illustrations/desert-stargazing.webp",
  "/brand/illustrations/rooftop-cinema.webp",
  "/brand/illustrations/ceramic-workshop.webp",
  "/brand/illustrations/supper-club.webp",
  "/brand/illustrations/nature-walk.webp",
  "/brand/illustrations/boardgame-night.webp",
] as const;

type DeliveryFilter = "all" | SamplePlan["deliveryMode"];
type PriceFilter = "all" | "free" | "paid";

export function DiscoverClient({ initialWorld }: { initialWorld?: string }) {
  const [world, setWorld] = useState<string>(initialWorld ?? "all");
  const [delivery, setDelivery] = useState<DeliveryFilter>("all");
  const [price, setPrice] = useState<PriceFilter>("all");
  const [query, setQuery] = useState("");

  const results = useMemo(() => {
    return PUBLIC_SAMPLE_PLANS.filter((p) => {
      if (world !== "all" && p.world !== world) return false;
      if (delivery !== "all" && p.deliveryMode !== delivery) return false;
      if (price === "free" && p.priceLabel !== "رایگان") return false;
      if (price === "paid" && p.priceLabel === "رایگان") return false;
      if (query.trim()) {
        const q = query.trim();
        if (!p.title.includes(q) && !p.summary.includes(q)) return false;
      }
      return true;
    });
  }, [world, delivery, price, query]);

  const reset = () => {
    setWorld("all");
    setDelivery("all");
    setPrice("all");
    setQuery("");
  };

  return (
    <div className="discover">
      {/* ── Filter bar ─────────────────────────────────────────────── */}
      <div className="filter-bar">
        <div className="filter-bar__search">
          <IconSearch size={18} className="filter-bar__search-icon" />
          <input
            id="q"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جست‌وجو در تجربه‌ها…"
            aria-label="جست‌وجو در تجربه‌ها"
          />
        </div>

        <div className="filter-bar__group">
          <span className="filter-bar__label">جهان</span>
          <div className="filter-bar__chips" role="group" aria-label="فیلتر جهان">
            <button
              type="button"
              className="chip"
              aria-pressed={world === "all"}
              onClick={() => setWorld("all")}
            >
              همه
            </button>
            {WORLDS.map((w) => (
              <button
                key={w.id}
                type="button"
                className="chip"
                aria-pressed={world === w.id}
                onClick={() => setWorld(w.id)}
              >
                {w.label}
              </button>
            ))}
          </div>
        </div>

        <div className="filter-bar__row">
          <div className="filter-bar__group">
            <span className="filter-bar__label">نوع برگزاری</span>
            <div className="filter-bar__chips" role="group" aria-label="فیلتر نوع برگزاری">
              {(
                [
                  ["all", "همه"],
                  ["onsite", "حضوری"],
                  ["online", "آنلاین"],
                  ["hybrid", "ترکیبی"],
                ] as [DeliveryFilter, string][]
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  className="chip"
                  aria-pressed={delivery === val}
                  onClick={() => setDelivery(val)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="filter-bar__group">
            <span className="filter-bar__label">قیمت</span>
            <div className="filter-bar__chips" role="group" aria-label="فیلتر قیمت">
              {(
                [
                  ["all", "همه"],
                  ["free", "رایگان"],
                  ["paid", "پرداختی"],
                ] as [PriceFilter, string][]
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  className="chip"
                  aria-pressed={price === val}
                  onClick={() => setPrice(val)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Result bar ─────────────────────────────────────────────── */}
      <div className="result-bar">
        <span className="result-bar__count">
          <span className="fa-num">{results.length}</span> تجربه
          <span className="sample-note2" role="note">
            داده‌ی نمایشی
          </span>
        </span>
        <button type="button" className="btn btn--ghost btn--sm" onClick={reset}>
          پاک کردن فیلترها
        </button>
      </div>

      {/* ── Results ────────────────────────────────────────────────── */}
      {results.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state__icon" aria-hidden="true">
            <IconSparkle size={26} />
          </span>
          <p className="empty-state__title">تجربه‌ای پیدا نشد</p>
          <p className="empty-state__text">
            با این فیلترها چیزی نیست. فیلترها را پاک کن یا جهان دیگری را امتحان کن.
          </p>
          <button type="button" className="btn btn--soft" onClick={reset}>
            پاک کردن فیلترها
          </button>
        </div>
      ) : (
        <div className="exp-list">
          {results.map((p, i) => (
            <Link
              key={p.id}
              href={`/plans/${p.id}`}
              className={`exp-row${i % 2 === 1 ? " exp-row--flip" : ""}`}
            >
              <span className="exp-row__art">
                <Image
                  src={ART[i % ART.length] ?? ART[0]}
                  alt=""
                  width={1536}
                  height={1024}
                  sizes="(max-width: 760px) 88vw, 420px"
                  priority={i === 0}
                />
              </span>
              <span className="exp-row__body">
                <span className="exp-row__world">{p.world}</span>
                <h3 className="exp-row__title">{p.title}</h3>
                <p className="exp-row__summary">{p.summary}</p>
                <span className="exp-row__meta">
                  <span>{p.priceLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{p.capacityLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{DELIVERY_LABEL[p.deliveryMode]}</span>
                </span>
                <span className="exp-row__cta">
                  <span>دیدن پلن</span>
                  <IconArrowLeft size={16} />
                </span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
