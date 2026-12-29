"use client";

import { useState } from "react";
import { Badge, planStatusBadge } from "@/components/ui/badge";
import { DetailsDrawer } from "@/components/ui/details-drawer";

export interface AdminPlanRow {
  id: string;
  title: string;
  status: string;
  startsAt: string | null;
  world: string | null;
}

function faDay(day: string): string {
  return new Date(day).toLocaleDateString("fa-IR", {
    calendar: "persian",
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function faTime(ts: string | null): string {
  if (!ts) return "—";
  return new Date(ts).toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" });
}

/**
 * Calendar list grouped by day. Read-only: the drawer shows the full plan id
 * and start time; editing a session is a separate workflow.
 */
export function CalendarClient({ byDay }: { byDay: Array<[string, AdminPlanRow[]]> }) {
  const [viewing, setViewing] = useState<AdminPlanRow | null>(null);

  return (
    <>
      <div className="stack">
        {byDay.map(([day, plans]) => (
          <section className="panel" key={day}>
            <div className="panel__head">
              <div>
                <h2>{faDay(day)}</h2>
                <p>{plans.length.toLocaleString("fa-IR")} پلن</p>
              </div>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>عنوان</th>
                    <th>وضعیت</th>
                    <th>دنیا</th>
                    <th>ساعت</th>
                    <th className="col-actions">عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {plans.map((p) => {
                    const badge = planStatusBadge(p.status);
                    return (
                      <tr key={p.id}>
                        <td>{p.title}</td>
                        <td>
                          <Badge tone={badge.tone}>{badge.label}</Badge>
                        </td>
                        <td>{p.world ?? <span className="muted">—</span>}</td>
                        <td className="num">{faTime(p.startsAt)}</td>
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
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>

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
            { label: "شروع", value: viewing.startsAt ? new Date(viewing.startsAt).toLocaleString("fa-IR", { calendar: "persian", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "—" },
          ]}
        />
      ) : null}
    </>
  );
}
