"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge, planStatusBadge } from "@/components/ui/badge";
import { DetailsDrawer } from "@/components/ui/details-drawer";
import { ListToolbar } from "@/components/ui/list-toolbar";
import {
  serializeListQuery,
  type ListQuery,
  type ListQuerySpec,
  type ListResult,
} from "@/lib/admin/list-query";
import { ReviewActions } from "./review-actions";
import { PLANS_FILTERS, PLANS_QUERY_SPEC, type AdminPlanRow } from "./plans-list";

export type { AdminPlanRow } from "./plans-list";

function formatToman(rial: number | null): string {
  if (rial === null) return "—";
  return `${Math.round(rial / 10).toLocaleString("fa-IR")} تومان`;
}

function visibilityLabel(v: AdminPlanRow["visibility"]): string {
  return v === "public" ? "عمومی" : v === "confidential" ? "محرمانه" : "خصوصی";
}

function faDate(ts: number | string | null): string {
  if (ts === null) return "—";
  return new Date(ts).toLocaleDateString("fa-IR", {
    calendar: "persian",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

const COLUMNS: Array<{ key: string; label: string; sortable: boolean }> = [
  { key: "title", label: "عنوان", sortable: true },
  { key: "status", label: "وضعیت", sortable: true },
  { key: "world", label: "دنیا", sortable: false },
  { key: "visibility", label: "نمایش", sortable: false },
  { key: "price", label: "قیمت", sortable: false },
  { key: "capacity", label: "ظرفیت", sortable: true },
  { key: "startsAt", label: "شروع", sortable: true },
];

function sortHref(query: ListQuery, spec: ListQuerySpec, field: string): string {
  const next: ListQuery = {
    ...query,
    sort: field,
    dir: query.sort === field && query.dir === "desc" ? "asc" : "desc",
    page: 1,
  };
  const qs = serializeListQuery(next, spec);
  return qs ? `/plans?${qs}` : "/plans";
}

/**
 * Plans list with a per-row details drawer, shared list toolbar and sortable
 * headers. The table stays server-rendered; only the drawer and the review
 * actions are client-side.
 */
export function PlansClient({
  query,
  result,
  canReview,
}: {
  query: ListQuery;
  result: ListResult<AdminPlanRow>;
  canReview: boolean;
}) {
  const [viewing, setViewing] = useState<AdminPlanRow | null>(null);

  return (
    <>
      <ListToolbar
        query={query}
        filters={PLANS_FILTERS.map((f) => ({ ...f, options: [...f.options] }))}
        total={result.total}
        all={result.all}
        page={result.page}
        pageCount={result.pageCount}
        pageSize={result.pageSize}
        searchPlaceholder="جست‌وجوی عنوان، دنیا یا شناسه"
        unitLabel="پلن"
      />

      {result.rows.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state__icon" aria-hidden="true">
            ◌
          </div>
          <h3>پلنی با این فیلتر پیدا نشد</h3>
          <p>فیلترها را پاک کنید یا عبارت دیگری جست‌وجو کنید</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                {COLUMNS.map((c) => (
                  <th
                    key={c.key}
                    aria-sort={
                      c.sortable && query.sort === c.key
                        ? query.dir === "asc"
                          ? "ascending"
                          : "descending"
                        : undefined
                    }
                  >
                    {c.sortable ? (
                      <Link href={sortHref(query, PLANS_QUERY_SPEC, c.key)} className="th-sort">
                        {c.label}
                        <span aria-hidden="true" className="th-sort__arrow">
                          {query.sort === c.key ? (query.dir === "asc" ? "▲" : "▼") : "↕"}
                        </span>
                      </Link>
                    ) : (
                      c.label
                    )}
                  </th>
                ))}
                <th className="col-actions">عملیات</th>
              </tr>
            </thead>
            <tbody>
              {result.rows.map((p) => {
                const badge = planStatusBadge(p.status);
                return (
                  <tr key={p.id}>
                    <td>{p.title}</td>
                    <td>
                      <Badge tone={badge.tone}>{badge.label}</Badge>
                    </td>
                    <td>{p.world ?? <span className="muted">—</span>}</td>
                    <td>
                      <Badge tone={p.visibility === "public" ? "info" : "neutral"}>
                        {visibilityLabel(p.visibility)}
                      </Badge>
                    </td>
                    <td className="num">
                      {p.priceModel === "free" ? (
                        <Badge tone="ok">رایگان</Badge>
                      ) : (
                        formatToman(p.amount)
                      )}
                    </td>
                    <td className="num">
                      {p.capacity === null ? (
                        <span className="muted">نامحدود</span>
                      ) : (
                        `${p.seatsTaken.toLocaleString("fa-IR")} / ${p.capacity.toLocaleString("fa-IR")}`
                      )}
                    </td>
                    <td className="num">{faDate(p.startsAt)}</td>
                    <td className="col-actions">
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn btn--sm btn--ghost"
                          onClick={() => setViewing(p)}
                          aria-label={`جزئیات ${p.title}`}
                        >
                          جزئیات
                        </button>
                        {canReview && p.status === "pending_review" ? (
                          <ReviewActions planId={p.id} />
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {viewing ? (
        <DetailsDrawer
          title={viewing.title}
          id={viewing.id}
          onClose={() => setViewing(null)}
          fields={[
            {
              label: "وضعیت",
              value: (
                <Badge tone={planStatusBadge(viewing.status).tone}>
                  {planStatusBadge(viewing.status).label}
                </Badge>
              ),
            },
            { label: "دنیا", value: viewing.world ?? <span className="muted">—</span> },
            { label: "نمایش", value: visibilityLabel(viewing.visibility) },
            {
              label: "قیمت",
              value: viewing.priceModel === "free" ? "رایگان" : formatToman(viewing.amount),
            },
            {
              label: "ظرفیت",
              value:
                viewing.capacity === null
                  ? "نامحدود"
                  : `${viewing.seatsTaken.toLocaleString("fa-IR")} / ${viewing.capacity.toLocaleString("fa-IR")}`,
            },
            { label: "میزبان", value: viewing.hostId, mono: true },
            { label: "شروع", value: faDate(viewing.startsAt) },
            { label: "تاریخ ساخت", value: faDate(viewing.createdAt) },
            { label: "تاریخ انتشار", value: faDate(viewing.publishedAt) },
          ]}
          footer={
            canReview && viewing.status === "pending_review" ? (
              <ReviewActions planId={viewing.id} />
            ) : undefined
          }
        />
      ) : null}
    </>
  );
}
