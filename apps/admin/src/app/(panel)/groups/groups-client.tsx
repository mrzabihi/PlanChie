"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { DetailsDrawer } from "@/components/ui/details-drawer";

export interface AdminGroupRow {
  id: string;
  name: string;
  handle: string;
  ownerId: string;
  visibility: string;
  joinPolicy: string;
  createdAt: number;
}

const VISIBILITY_LABELS: Record<string, string> = {
  public: "عمومی",
  private: "خصوصی",
  unlisted: "غیرفهرست‌شده",
};

const JOIN_LABELS: Record<string, string> = {
  open: "باز",
  approval: "با تأیید",
  invite_only: "فقط دعوت",
};

function faDate(ts: number): string {
  return new Date(ts).toLocaleDateString("fa-IR", {
    calendar: "persian",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function GroupsClient({ rows }: { rows: AdminGroupRow[] }) {
  const [viewing, setViewing] = useState<AdminGroupRow | null>(null);

  return (
    <>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>نام</th>
              <th>شناسه</th>
              <th>نمایش</th>
              <th>نحوهٔ عضویت</th>
              <th>تاریخ ساخت</th>
              <th className="col-actions">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((g) => (
              <tr key={g.id}>
                <td>{g.name}</td>
                <td className="mono" dir="ltr">
                  @{g.handle}
                </td>
                <td>
                  <Badge tone={g.visibility === "public" ? "info" : "neutral"}>
                    {VISIBILITY_LABELS[g.visibility] ?? g.visibility}
                  </Badge>
                </td>
                <td>{JOIN_LABELS[g.joinPolicy] ?? g.joinPolicy}</td>
                <td className="num">{faDate(g.createdAt)}</td>
                <td className="col-actions">
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn btn--sm btn--ghost"
                      onClick={() => setViewing(g)}
                      aria-label={`جزئیات ${g.name}`}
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
          title={viewing.name}
          subtitle={`@${viewing.handle}`}
          id={viewing.id}
          onClose={() => setViewing(null)}
          fields={[
            { label: "نام", value: viewing.name },
            { label: "شناسه", value: `@${viewing.handle}`, mono: true },
            { label: "نمایش", value: VISIBILITY_LABELS[viewing.visibility] ?? viewing.visibility },
            { label: "نحوهٔ عضویت", value: JOIN_LABELS[viewing.joinPolicy] ?? viewing.joinPolicy },
            { label: "مالک", value: viewing.ownerId, mono: true },
            { label: "تاریخ ساخت", value: faDate(viewing.createdAt) },
          ]}
        />
      ) : null}
    </>
  );
}
