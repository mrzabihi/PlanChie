"use client";

import { useState } from "react";
import { Badge, planStatusBadge } from "@/components/ui/badge";
import { DetailsDrawer } from "@/components/ui/details-drawer";
import { ReviewActions } from "./review-actions";

export interface AdminPlanRow {
  id: string;
  title: string;
  hostId: string;
  world: string | null;
  status: string;
  visibility: "public" | "private" | "confidential";
  priceModel: "free" | "paid";
  amount: number | null;
  capacity: number | null;
  seatsTaken: number;
  startsAt: string | null;
  createdAt: number;
  publishedAt: string | null;
}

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

/**
 * Plans list with a per-row details drawer. The table stays a server-rendered
 * list; only the drawer and the review actions are client-side.
 */
export function PlansClient({
  rows,
  canReview,
}: {
  rows: AdminPlanRow[];
  canReview: boolean;
}) {
  const [viewing, setViewing] = useState<AdminPlanRow | null>(null);

  return (
    <>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>عنوان</th>
              <th>وضعیت</th>
              <th>دنیا</th>
              <th>نمایش</th>
              <th>قیمت</th>
              <th>ظرفیت</th>
              <th>شروع</th>
              <th className="col-actions">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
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

      {viewing ? (
        <DetailsDrawer
          title={viewing.title}
          id={viewing.id}
          onClose={() => setViewing(null)}
          fields={[
            { label: "وضعیت", value: <Badge tone={planStatusBadge(viewing.status).tone}>{planStatusBadge(viewing.status).label}</Badge> },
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
