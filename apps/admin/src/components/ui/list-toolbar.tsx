"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { PAGE_SIZES, type ListQuery } from "@/lib/admin/list-query";

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterDef {
  name: string;
  label: string;
  options: FilterOption[];
}

/**
 * Shared list toolbar (directive §5): normalized Persian search, specialised
 * filters, real result count, clear-filters, page-size and pagination.
 *
 * State lives in the URL so the table, the counter and the metric cards all
 * read the same filtered result, and returning to the list preserves the
 * filter and the page. Non-sensitive filters only — never an id or contact.
 */
export function ListToolbar({
  query,
  filters,
  total,
  all,
  page,
  pageCount,
  pageSize,
  searchPlaceholder,
  unitLabel,
}: {
  query: ListQuery;
  filters: FilterDef[];
  total: number;
  all: number;
  page: number;
  pageCount: number;
  pageSize: number;
  searchPlaceholder?: string;
  unitLabel: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [text, setText] = useState(query.q);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep the input in sync when the URL changes from outside (back/forward).
  useEffect(() => {
    setText(query.q);
  }, [query.q]);

  function push(next: Partial<ListQuery>) {
    const merged: ListQuery = { ...query, ...next };
    const sp = new URLSearchParams();
    if (merged.q) sp.set("q", merged.q);
    for (const [name, value] of Object.entries(merged.filters)) {
      if (value) sp.set(name, value);
    }
    if (merged.sort !== query.sort) sp.set("sort", merged.sort);
    if (merged.dir !== query.dir) sp.set("dir", merged.dir);
    if (merged.page > 1) sp.set("page", String(merged.page));
    if (merged.pageSize !== pageSize) sp.set("pageSize", String(merged.pageSize));
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  function onSearchChange(value: string) {
    setText(value);
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(() => {
      push({ q: value.trim(), page: 1 });
    }, 250);
  }

  const hasActive = Boolean(query.q) || Object.values(query.filters).some(Boolean);

  return (
    <div className="list-toolbar">
      <div className="list-toolbar__row">
        <label className="list-toolbar__search">
          <span className="sr-only">جست‌وجو</span>
          <input
            type="search"
            className="input"
            value={text}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder ?? "جست‌وجو"}
            aria-label="جست‌وجو"
          />
        </label>

        {filters.map((f) => (
          <label key={f.name} className="list-toolbar__filter">
            <span className="sr-only">{f.label}</span>
            <select
              className="input"
              value={query.filters[f.name] ?? ""}
              onChange={(e) => push({ filters: { ...query.filters, [f.name]: e.target.value }, page: 1 })}
              aria-label={f.label}
            >
              <option value="">{f.label}: همه</option>
              {f.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        ))}

        {hasActive ? (
          <button
            type="button"
            className="btn btn--sm btn--ghost"
            onClick={() => push({ q: "", filters: {}, page: 1 })}
          >
            پاک‌کردن فیلترها
          </button>
        ) : null}
      </div>

      <div className="list-toolbar__row list-toolbar__row--meta">
        <p className="list-toolbar__count" role="status" aria-live="polite">
          {hasActive
            ? `${total.toLocaleString("fa-IR")} از ${all.toLocaleString("fa-IR")} ${unitLabel}`
            : `${all.toLocaleString("fa-IR")} ${unitLabel}`}
        </p>

        <div className="list-toolbar__pager">
          <label className="list-toolbar__size">
            <span>در هر صفحه</span>
            <select
              className="input"
              value={pageSize}
              onChange={(e) => push({ pageSize: Number(e.target.value), page: 1 })}
              aria-label="تعداد در هر صفحه"
            >
              {PAGE_SIZES.map((n) => (
                <option key={n} value={n}>
                  {n.toLocaleString("fa-IR")}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            className="btn btn--sm btn--ghost"
            disabled={page <= 1}
            onClick={() => push({ page: page - 1 })}
            aria-label="صفحهٔ قبل"
          >
            قبلی
          </button>
          <span className="list-toolbar__page" aria-current="page">
            صفحهٔ {page.toLocaleString("fa-IR")} از {pageCount.toLocaleString("fa-IR")}
          </span>
          <button
            type="button"
            className="btn btn--sm btn--ghost"
            disabled={page >= pageCount}
            onClick={() => push({ page: page + 1 })}
            aria-label="صفحهٔ بعد"
          >
            بعدی
          </button>
        </div>
      </div>
    </div>
  );
}
