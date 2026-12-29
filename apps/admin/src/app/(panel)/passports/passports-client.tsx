"use client";

import { useState } from "react";
import { DetailsDrawer } from "@/components/ui/details-drawer";

export interface PassportAdminRow {
  userId: string;
  planId: string;
  world: string | null;
  earnedAt: string;
}

function faDate(ts: string): string {
  return new Date(ts).toLocaleDateString("fa-IR", {
    calendar: "persian",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/**
 * Passport stamps list. Read-only by design: stamps are only written by the
 * server after a verified attendance, so the drawer shows the full ids and
 * dates without any edit action.
 */
export function PassportsClient({ rows }: { rows: PassportAdminRow[] }) {
  const [viewing, setViewing] = useState<PassportAdminRow | null>(null);

  return (
    <>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>کاربر</th>
              <th>پلن</th>
              <th>دنیا</th>
              <th>تاریخ دریافت</th>
              <th className="col-actions">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s, i) => (
              <tr key={`${s.userId}-${s.planId}-${i}`}>
                <td className="mono" dir="ltr">
                  {s.userId.slice(0, 12)}…
                </td>
                <td className="mono" dir="ltr">
                  {s.planId.slice(0, 12)}…
                </td>
                <td>{s.world ?? <span className="muted">—</span>}</td>
                <td className="num">{faDate(s.earnedAt)}</td>
                <td className="col-actions">
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn btn--sm btn--ghost"
                      onClick={() => setViewing(s)}
                      aria-label={`جزئیات مهر ${s.userId.slice(0, 8)}`}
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
          title="مهر گذرنامه"
          id={`${viewing.userId}:${viewing.planId}`}
          onClose={() => setViewing(null)}
          fields={[
            { label: "کاربر", value: viewing.userId, mono: true },
            { label: "پلن", value: viewing.planId, mono: true },
            { label: "دنیا", value: viewing.world ?? <span className="muted">—</span> },
            { label: "تاریخ دریافت", value: faDate(viewing.earnedAt) },
          ]}
        />
      ) : null}
    </>
  );
}
