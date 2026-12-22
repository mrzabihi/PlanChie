"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useTransition } from "react";
import type { PassportExperiencePage } from "@planchie/core";

/**
 * PS06 — «بین مهرهایم تجربهای پیدا کنم».
 *
 * Filter controls (role / year / world) + pagination. Filters live in the URL
 * query string, so an unrelated refresh keeps the current filter and page
 * instead of resetting them. The total shown is the GLOBAL filtered total
 * (from the server), never the current page's length.
 */

const ROLE_OPTIONS: { value: string; label: string }[] = [
  { value: "all", label: "همه" },
  { value: "hosted", label: "میزبان بودم" },
  { value: "attended", label: "شرکت کردم" },
];

function faNum(n: number): string {
  return n.toLocaleString("fa-IR");
}

export function ExperienceIndex({ data }: { data: PassportExperiencePage }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const setParam = useCallback(
    (key: string, value: string | null) => {
      const next = new URLSearchParams(searchParams.toString());
      if (value === null || value === "" || value === "all") next.delete(key);
      else next.set(key, value);
      // Any filter change resets to page 1.
      if (key !== "page") next.delete("page");
      const qs = next.toString();
      startTransition(() => {
        router.push(qs ? `/passport?${qs}` : "/passport", { scroll: false });
      });
    },
    [router, searchParams],
  );

  const { filters, facets, items, total, page, pageCount } = data;

  return (
    <section className="passport-index" aria-labelledby="passport-index-title">
      <div className="passport-index__head">
        <h2 id="passport-index-title" className="passport-index__title">
          جست‌وجو بین تجربه‌هایم
        </h2>
        <span className="passport-index__total" aria-live="polite">
          {faNum(total)} تجربه
        </span>
      </div>

      <div className="passport-index__filters" role="group" aria-label="فیلتر تجربه‌ها">
        <label className="passport-index__field">
          <span>نقش</span>
          <select
            value={filters.role}
            onChange={(e) => setParam("role", e.target.value)}
            disabled={isPending}
          >
            {ROLE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>

        <label className="passport-index__field">
          <span>سال</span>
          <select
            value={filters.year === null ? "" : String(filters.year)}
            onChange={(e) => setParam("year", e.target.value)}
            disabled={isPending}
          >
            <option value="">همهٔ سال‌ها</option>
            {facets.years.map((y) => (
              <option key={y} value={String(y)}>
                {faNum(y)}
              </option>
            ))}
          </select>
        </label>

        <label className="passport-index__field">
          <span>موضوع</span>
          <select
            value={filters.world ?? ""}
            onChange={(e) => setParam("world", e.target.value)}
            disabled={isPending}
          >
            <option value="">همهٔ موضوع‌ها</option>
            {facets.worlds.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
        </label>
      </div>

      {items.length === 0 ? (
        <p className="passport-index__empty" role="status">
          با این فیلترها تجربه‌ای پیدا نشد
        </p>
      ) : (
        <ul className="passport-index__list">
          {items.map((item) => (
            <li key={item.planId} className="passport-index__item">
              {item.artSrc ? (
                <img
                  src={item.artSrc}
                  alt=""
                  width={44}
                  height={44}
                  loading="lazy"
                  decoding="async"
                  className="sticker-thumb"
                  style={{ width: 44, height: 44 }}
                />
              ) : null}
              <div className="passport-index__meta">
                <span className="passport-index__name">{item.title}</span>
                <span className="passport-index__sub">
                  {[item.world, item.dateLabel, item.city].filter(Boolean).join(" · ")}
                </span>
                <span className="passport-index__badges">
                  {item.roles.includes("host") ? (
                    <span className="passport-index__badge">میزبان</span>
                  ) : null}
                  {item.roles.includes("participant") ? (
                    <span className="passport-index__badge">شرکت‌کننده</span>
                  ) : null}
                  {item.hasStamp ? (
                    <span className="passport-index__badge passport-index__badge--stamp">
                      مُهر خورده
                    </span>
                  ) : null}
                  {item.recurring ? (
                    <span className="passport-index__badge">تکرارشونده</span>
                  ) : null}
                </span>
              </div>
              <a href={`/plans/${item.planId}`} className="passport-index__link">
                مشاهدهٔ پلن
              </a>
            </li>
          ))}
        </ul>
      )}

      {pageCount > 1 ? (
        <nav className="passport-index__pager" aria-label="صفحه‌بندی تجربه‌ها">
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            disabled={page <= 1 || isPending}
            onClick={() => setParam("page", String(page - 1))}
          >
            صفحهٔ قبل
          </button>
          <span className="passport-index__pageno" aria-live="polite">
            صفحهٔ {faNum(page)} از {faNum(pageCount)}
          </span>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            disabled={page >= pageCount || isPending}
            onClick={() => setParam("page", String(page + 1))}
          >
            صفحهٔ بعد
          </button>
        </nav>
      ) : null}
    </section>
  );
}
