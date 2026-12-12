"use client";

import { useRouter } from "next/navigation";
import type { PassportAdminSnapshot } from "@planchie/core";

/**
 * PassportAdmin — the cross-user stamp ledger (read-only oversight).
 *
 * The snapshot is computed on the server (page.tsx) and passed down as props,
 * so this client component never imports server-only modules. Read-only on
 * purpose: a stamp is an earned fact, and there is no admin "create/delete"
 * that would fabricate one (non-negotiable #5).
 */

const fa = (n: number) => n.toLocaleString("fa-IR");

export function PassportAdmin({ snapshot }: { snapshot: PassportAdminSnapshot }) {
  const router = useRouter();

  return (
    <div className="pss">
      <header className="pss-head">
        <h1 className="pss-title">گذرنامه</h1>
        <p className="pss-sub">دفتر مُهرهای تجربه — کل سوابق اعضا، فقط‌خواندنی.</p>
      </header>

      <div className="pss-bar">
        <span className="pss-chip pss-chip--demo">نمونه/توسعه</span>
        <span className="pss-chip">
          آخرین داده: {new Intl.DateTimeFormat("fa-IR", { dateStyle: "short", timeStyle: "medium" }).format(new Date(snapshot.asOf))}
        </span>
        <button className="pss-refresh" type="button" onClick={() => router.refresh()}>
          به‌روزرسانی
        </button>
        <a className="pss-refresh pss-refresh--ghost" href="/admin">
          همهٔ ماژول‌ها
        </a>
      </div>

      <section className="pss-summary" aria-label="جمع کل">
        <div className="pss-stat">
          <span className="pss-stat__value">{fa(snapshot.totalStamps)}</span>
          <span className="pss-stat__label">مُهر</span>
        </div>
        <div className="pss-stat">
          <span className="pss-stat__value">{fa(snapshot.distinctUsers)}</span>
          <span className="pss-stat__label">عضو متمایز</span>
        </div>
      </section>

      <section className="pss-section" aria-label="دفتر مُهرها">
        <h2 className="pss-h2">دفتر مُهرها</h2>
        {snapshot.rows.length === 0 ? (
          <p className="pss-empty">هنوز مُهری ثبت نشده است — یک تجربهٔ تمام‌شده با «آره، مهرش کن» ثبت می‌شود.</p>
        ) : (
          <div className="pss-table-wrap">
            <table className="pss-table">
              <thead>
                <tr>
                  <th scope="col">عضو</th>
                  <th scope="col">تجربه (پلن)</th>
                  <th scope="col">جهان</th>
                  <th scope="col">تاریخ مُهر</th>
                </tr>
              </thead>
              <tbody>
                {snapshot.rows.map((r) => (
                  <tr key={`${r.userId}:${r.planId}`}>
                    <th scope="row" className="pss-cell-mono" dir="ltr">
                      {r.userId}
                    </th>
                    <td className="pss-cell-mono" dir="ltr">
                      {r.planId}
                    </td>
                    <td>{r.world ?? "—"}</td>
                    <td>
                      {new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" }).format(
                        new Date(r.earnedAt),
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="pss-note">
        مُهر یک واقعیتِ ثبت‌شده است، نه دادهٔ ورودی — به همین دلیل این دفتر فقط‌خواندنی است و هیچ
        مسیر ساخت یا حذفِ مدیریتی ندارد. شناسه‌ها به شکل خامِ فنی نمایش داده می‌شوند چون هنوز نمای
        انسانی عضو به این دفتر وصل نشده است.
      </p>
    </div>
  );
}
