"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { WORLDS } from "@/lib/worlds";
import { PUBLIC_SAMPLE_PLANS, DELIVERY_LABEL, type SamplePlan } from "@/lib/sample-plans";
import { WorldIcon } from "@/components/ui/world-icon";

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
      <div className="discover__filters card card--glass">
        <div className="field" style={{ marginBlockEnd: 0 }}>
          <label htmlFor="q">جست‌وجو</label>
          <input
            id="q"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="مثلاً: پیاده‌روی، سفال، شب…"
          />
        </div>

        <div className="discover__filter-group">
          <span className="discover__filter-label">جهان</span>
          <div className="discover__chips" role="group" aria-label="فیلتر جهان">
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
                <WorldIcon world={w.id} size={16} />
                {w.label}
              </button>
            ))}
          </div>
        </div>

        <div className="discover__filter-row">
          <div className="discover__filter-group">
            <span className="discover__filter-label">نوع برگزاری</span>
            <div className="discover__chips" role="group" aria-label="فیلتر نوع برگزاری">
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

          <div className="discover__filter-group">
            <span className="discover__filter-label">قیمت</span>
            <div className="discover__chips" role="group" aria-label="فیلتر قیمت">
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

      <div className="discover__resultbar">
        <span className="subtle">
          <span className="fa-num">{results.length}</span> تجربه
        </span>
        <button type="button" className="btn btn--ghost btn--sm" onClick={reset}>
          پاک کردن فیلترها
        </button>
      </div>

      {results.length === 0 ? (
        <div className="empty">
          <div className="empty__icon" aria-hidden="true">
            <WorldIcon world="خلاقیت" size={28} />
          </div>
          <p>تجربه‌ای با این فیلترها پیدا نشد.</p>
          <button type="button" className="btn btn--soft" onClick={reset}>
            پاک کردن فیلترها
          </button>
        </div>
      ) : (
        <div className="plans-grid stagger">
          {results.map((p, i) => (
            <Link
              key={p.id}
              href={`/plans/${p.id}`}
              className="plan-card card card--glass card--interactive"
              style={{ ["--i" as string]: i }}
            >
              <div className="plan-card__top">
                <span className="badge badge--gold">{p.world}</span>
                <span className="badge">{DELIVERY_LABEL[p.deliveryMode]}</span>
                <span className="badge badge--info">نمونه</span>
              </div>
              <h3 className="plan-card__title">{p.title}</h3>
              <p className="plan-card__summary muted">{p.summary}</p>
              <div className="plan-card__meta">
                <span className="subtle">{p.priceLabel}</span>
                <span className="subtle">·</span>
                <span className="subtle">{p.capacityLabel}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
