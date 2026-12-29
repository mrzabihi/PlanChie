"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
import { PlanFormDialog } from "./plan-form-dialog";
import { DeleteDialog } from "./delete-dialog";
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
  { key: "source", label: "منشأ", sortable: false },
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
 * headers. The table stays server-rendered; only the drawer, the review
 * actions and the row commands are client-side.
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
  const router = useRouter();
  const [viewing, setViewing] = useState<AdminPlanRow | null>(null);
  const [editing, setEditing] = useState<AdminPlanRow | null>(null);
  const [deleting, setDeleting] = useState<AdminPlanRow | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<{
    relations: { memberships: number; tickets: number };
    allowedActions: string[];
    version: number;
  } | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);

  // GET detail with relations + allowedActions (directive §6) — the drawer
  // shows what the server says the caller may do, not a client guess.
  useEffect(() => {
    if (!viewing) {
      setDetail(null);
      setDetailError(null);
      return;
    }
    let cancelled = false;
    setDetail(null);
    setDetailError(null);
    fetch("/api/plans/commands", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "detail", id: viewing.id }),
    })
      .then(async (r) => {
        const d = (await r.json().catch(() => ({}))) as {
          plan?: {
            relations: { memberships: number; tickets: number };
            allowedActions: string[];
            version: number;
          };
          message_fa?: string;
        };
        if (cancelled) return;
        if (!r.ok || !d.plan) {
          setDetailError(d.message_fa ?? "خواندن جزئیات ناموفق بود");
          return;
        }
        setDetail({
          relations: d.plan.relations,
          allowedActions: d.plan.allowedActions,
          version: d.plan.version,
        });
      })
      .catch(() => {
        if (!cancelled) setDetailError("ارتباط با سرور برقرار نشد");
      });
    return () => {
      cancelled = true;
    };
  }, [viewing]);

  async function command(action: "duplicate" | "archive" | "delete", id: string) {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch("/api/plans/commands", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, id }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message_fa?: string };
      if (!res.ok || !data.ok) {
        setError(data.message_fa ?? "عملیات ناموفق بود");
        return;
      }
      setViewing(null);
      router.refresh();
    } catch {
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setBusyId(null);
    }
  }

  const hasFilters = query.q !== "" || Object.values(query.filters).some(Boolean);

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

      {error ? <p className="form-error">{error}</p> : null}

      {result.rows.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state__icon" aria-hidden="true">
            ◌
          </div>
          <h3>پلنی با این شرایط پیدا نشد</h3>
          <p>فیلترها را پاک کنید یا عبارت دیگری جست‌وجو کنید</p>
          {hasFilters ? (
            <div style={{ marginTop: 16 }}>
              <Link href="/plans" className="btn btn--sm btn--ghost">
                پاک کردن فیلترها
              </Link>
            </div>
          ) : null}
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
                      {p.demo ? (
                        <span className="source-badge">نمونه</span>
                      ) : (
                        <span className="muted">دستی</span>
                      )}
                    </td>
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
                        {canReview ? (
                          <button
                            type="button"
                            className="btn btn--sm btn--ghost"
                            onClick={() => setEditing(p)}
                            aria-label={`ویرایش ${p.title}`}
                          >
                            ویرایش
                          </button>
                        ) : null}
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
            {
              label: "منشأ",
              value: viewing.demo ? (
                <span className="source-badge">نمونه</span>
              ) : (
                <span className="muted">دستی</span>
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
            { label: "نسخه", value: viewing.version.toLocaleString("fa-IR") },
            {
              label: "روابط",
              value: detailError ? (
                <span className="form-error">{detailError}</span>
              ) : detail === null ? (
                <span className="muted">در حال بارگذاری…</span>
              ) : (
                `${detail.relations.memberships.toLocaleString("fa-IR")} عضو، ${detail.relations.tickets.toLocaleString("fa-IR")} بلیت`
              ),
            },
          ]}
          footer={
            canReview ? (
              <div className="row-actions">
                {detail === null || detail.allowedActions.includes("edit") ? (
                  <button
                    type="button"
                    className="btn btn--sm"
                    onClick={() => {
                      setEditing(viewing);
                      setViewing(null);
                    }}
                  >
                    ویرایش
                  </button>
                ) : null}
                {detail === null || detail.allowedActions.includes("duplicate") ? (
                  <button
                    type="button"
                    className="btn btn--sm btn--ghost"
                    disabled={busyId === viewing.id}
                    onClick={() => command("duplicate", viewing.id)}
                  >
                    تکثیر
                  </button>
                ) : null}
                {detail === null || detail.allowedActions.includes("archive") ? (
                  <button
                    type="button"
                    className="btn btn--sm btn--ghost"
                    disabled={busyId === viewing.id}
                    onClick={() => command("archive", viewing.id)}
                  >
                    بایگانی
                  </button>
                ) : null}
                {detail === null || detail.allowedActions.includes("delete") ? (
                  <button
                    type="button"
                    className="btn btn--sm btn--danger"
                    disabled={busyId === viewing.id}
                    onClick={() => setDeleting(viewing)}
                  >
                    حذف
                  </button>
                ) : null}
                {viewing.status === "pending_review" ? (
                  <ReviewActions planId={viewing.id} />
                ) : null}
              </div>
            ) : undefined
          }
        />
      ) : null}

      {editing ? (
        <PlanFormDialog mode="edit" plan={editing} onClose={() => setEditing(null)} />
      ) : null}

      {deleting ? (
        <DeleteDialog
          planId={deleting.id}
          title={deleting.title}
          busy={busyId === deleting.id}
          onClose={() => setDeleting(null)}
          onConfirm={() => {
            const id = deleting.id;
            setDeleting(null);
            void command("delete", id);
          }}
        />
      ) : null}
    </>
  );
}
