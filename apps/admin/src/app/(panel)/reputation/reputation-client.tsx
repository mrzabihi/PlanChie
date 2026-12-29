"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { DetailsDrawer } from "@/components/ui/details-drawer";

export interface AdminRatingRow {
  identity: "experience" | "organizer" | "group";
  targetId: string;
  overall: number;
  status: string;
  createdAt: string;
}

const IDENTITY_LABELS: Record<string, string> = {
  experience: "تجربه",
  organizer: "برگزارکننده",
  group: "گروه",
};

const STATUS_LABELS: Record<string, { tone: "ok" | "warn" | "danger" | "neutral"; label: string }> = {
  approved: { tone: "ok", label: "تأییدشده" },
  pending: { tone: "warn", label: "در انتظار" },
  rejected: { tone: "danger", label: "ردشده" },
  flagged: { tone: "danger", label: "علامت‌خورده" },
};

function faDate(ts: string): string {
  return new Date(ts).toLocaleDateString("fa-IR", {
    calendar: "persian",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/**
 * Reputation list grouped by the three independent identities. Read-only:
 * scores are written only by the server after verified attendance and curator
 * review, so the drawer shows the full target id and date without an edit
 * action.
 */
export function ReputationClient({ rows }: { rows: AdminRatingRow[] }) {
  const [viewing, setViewing] = useState<AdminRatingRow | null>(null);

  const byIdentity = new Map<string, AdminRatingRow[]>();
  for (const r of rows) {
    const list = byIdentity.get(r.identity) ?? [];
    list.push(r);
    byIdentity.set(r.identity, list);
  }

  return (
    <>
      <div className="stack">
        {(["experience", "organizer", "group"] as const).map((identity) => {
          const list = byIdentity.get(identity) ?? [];
          if (list.length === 0) return null;
          const avg = list.reduce((s, r) => s + r.overall, 0) / list.length;
          return (
            <section className="panel" key={identity}>
              <div className="panel__head">
                <div>
                  <h2>{IDENTITY_LABELS[identity]}</h2>
                  <p>
                    {list.length.toLocaleString("fa-IR")} امتیاز — میانگین{" "}
                    {avg.toLocaleString("fa-IR", { maximumFractionDigits: 1 })} از ۵
                  </p>
                </div>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>هدف</th>
                      <th>امتیاز</th>
                      <th>وضعیت</th>
                      <th>تاریخ</th>
                      <th className="col-actions">عملیات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((r, i) => {
                      const st = STATUS_LABELS[r.status] ?? { tone: "neutral" as const, label: r.status };
                      return (
                        <tr key={`${r.targetId}-${i}`}>
                          <td className="mono" dir="ltr">
                            {r.targetId.slice(0, 14)}…
                          </td>
                          <td className="num">{r.overall.toLocaleString("fa-IR")} / ۵</td>
                          <td>
                            <Badge tone={st.tone}>{st.label}</Badge>
                          </td>
                          <td className="num">{faDate(r.createdAt)}</td>
                          <td className="col-actions">
                            <div className="row-actions">
                              <button
                                type="button"
                                className="btn btn--sm btn--ghost"
                                onClick={() => setViewing(r)}
                                aria-label={`جزئیات امتیاز ${r.targetId.slice(0, 8)}`}
                              >
                                جزئیات
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}
      </div>

      {viewing ? (
        <DetailsDrawer
          title={`امتیاز ${IDENTITY_LABELS[viewing.identity] ?? viewing.identity}`}
          id={viewing.targetId}
          onClose={() => setViewing(null)}
          fields={[
            { label: "هویت", value: IDENTITY_LABELS[viewing.identity] ?? viewing.identity },
            { label: "هدف", value: viewing.targetId, mono: true },
            { label: "امتیاز", value: `${viewing.overall.toLocaleString("fa-IR")} از ۵` },
            {
              label: "وضعیت",
              value: (STATUS_LABELS[viewing.status] ?? { label: viewing.status }).label,
            },
            { label: "تاریخ", value: faDate(viewing.createdAt) },
          ]}
        />
      ) : null}
    </>
  );
}
