"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { DetailsDrawer } from "@/components/ui/details-drawer";

export interface InviteAdminRow {
  id: string;
  planId: string;
  title: string;
  status: "active" | "cancelled";
  locked: boolean;
  maxUses: number | null;
  usesCount: number;
  activeGrants: number;
  createdBy: string;
  createdAt: number;
  expiresAt: number | null;
}

function faDate(ts: number | null): string {
  if (ts === null) return "ندارد";
  return new Date(ts).toLocaleDateString("fa-IR", {
    calendar: "persian",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function InvitationsClient({ rows }: { rows: InviteAdminRow[] }) {
  const [viewing, setViewing] = useState<InviteAdminRow | null>(null);

  return (
    <>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>عنوان</th>
              <th>وضعیت</th>
              <th>قفل</th>
              <th>استفاده</th>
              <th>دسترسی فعال</th>
              <th>انقضا</th>
              <th>تاریخ ساخت</th>
              <th className="col-actions">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((inv) => (
              <tr key={inv.id}>
                <td>{inv.title}</td>
                <td>
                  <Badge tone={inv.status === "active" ? "ok" : "danger"}>
                    {inv.status === "active" ? "فعال" : "لغوشده"}
                  </Badge>
                </td>
                <td>
                  <Badge tone={inv.locked ? "warn" : "neutral"}>
                    {inv.locked ? "با رمز" : "باز"}
                  </Badge>
                </td>
                <td className="num">
                  {inv.usesCount.toLocaleString("fa-IR")}
                  {inv.maxUses !== null ? ` / ${inv.maxUses.toLocaleString("fa-IR")}` : ""}
                </td>
                <td className="num">{inv.activeGrants.toLocaleString("fa-IR")}</td>
                <td className="num">{faDate(inv.expiresAt)}</td>
                <td className="num">{faDate(inv.createdAt)}</td>
                <td className="col-actions">
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn btn--sm btn--ghost"
                      onClick={() => setViewing(inv)}
                      aria-label={`جزئیات ${inv.title}`}
                    >
                      جزئیات
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {viewing ? (
        <DetailsDrawer
          title={viewing.title}
          id={viewing.id}
          onClose={() => setViewing(null)}
          fields={[
            {
              label: "وضعیت",
              value: viewing.status === "active" ? "فعال" : "لغوشده",
            },
            { label: "قفل", value: viewing.locked ? "با رمز" : "باز" },
            {
              label: "استفاده",
              value:
                viewing.maxUses !== null
                  ? `${viewing.usesCount.toLocaleString("fa-IR")} / ${viewing.maxUses.toLocaleString("fa-IR")}`
                  : viewing.usesCount.toLocaleString("fa-IR"),
            },
            { label: "دسترسی فعال", value: viewing.activeGrants.toLocaleString("fa-IR") },
            { label: "پلن", value: viewing.planId, mono: true },
            { label: "سازنده", value: viewing.createdBy, mono: true },
            { label: "انقضا", value: faDate(viewing.expiresAt) },
            { label: "تاریخ ساخت", value: faDate(viewing.createdAt) },
          ]}
        />
      ) : null}
    </>
  );
}
