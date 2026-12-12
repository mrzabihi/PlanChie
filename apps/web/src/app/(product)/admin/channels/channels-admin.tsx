"use client";

import { useRouter } from "next/navigation";
import type { ChannelAdminSnapshot } from "@planchie/core";

/**
 * ChannelsAdmin — per-channel operational summary «کانال‌های من».
 *
 * The snapshot is computed on the server (page.tsx) from the demo readmodel
 * and passed down as props, so this client component never imports server-only
 * modules. Honest by construction: numbers are labelled «نمونه/توسعه» and the
 * CSV export link points at the server route that regenerates the same demo
 * snapshot (no real transaction data yet).
 */

const fa = (n: number) => n.toLocaleString("fa-IR");

export function ChannelsAdmin({ snapshot }: { snapshot: ChannelAdminSnapshot }) {
  const router = useRouter();
  const total = snapshot.rows.reduce(
    (acc, r) => ({
      plans: acc.plans + r.planCount,
      occurrences: acc.occurrences + r.occurrenceCount,
      requests: acc.requests + r.openRequestCount,
      paid: acc.paid + r.paidOrderCount,
      revenue: acc.revenue + r.revenueTomans,
      checkins: acc.checkins + r.checkedInCount,
    }),
    { plans: 0, occurrences: 0, requests: 0, paid: 0, revenue: 0, checkins: 0 },
  );

  return (
    <div className="cha">
      <header className="cha-head">
        <h1 className="cha-title">کانال‌های من</h1>
        <p className="cha-sub">
          نمای عملیاتی هر کانال — پلن، نوبت، درخواست باز، سفارش قطعی، درآمد و ورود موفق.
        </p>
      </header>

      <div className="cha-bar">
        <span className="cha-chip cha-chip--demo">نمونه/توسعه</span>
        <span className="cha-chip">محیط: توسعه</span>
        <span className="cha-chip">
          آخرین داده: {new Intl.DateTimeFormat("fa-IR", { dateStyle: "short", timeStyle: "medium" }).format(new Date(snapshot.asOf))}
        </span>
        <button className="cha-refresh" type="button" onClick={() => router.refresh()}>
          به‌روزرسانی
        </button>
        <a className="cha-export" href="/api/admin/channels/export" download>
          خروجی CSV
        </a>
        <a className="cha-export" href="/admin/operations">
          مرکز عملیات
        </a>
      </div>

      <section className="cha-summary" aria-label="جمع کل">
        <div className="cha-stat">
          <span className="cha-stat__value">{fa(total.plans)}</span>
          <span className="cha-stat__label">پلن</span>
        </div>
        <div className="cha-stat">
          <span className="cha-stat__value">{fa(total.occurrences)}</span>
          <span className="cha-stat__label">نوبت</span>
        </div>
        <div className="cha-stat">
          <span className="cha-stat__value">{fa(total.requests)}</span>
          <span className="cha-stat__label">درخواست باز</span>
        </div>
        <div className="cha-stat">
          <span className="cha-stat__value">{fa(total.paid)}</span>
          <span className="cha-stat__label">سفارش قطعی</span>
        </div>
        <div className="cha-stat">
          <span className="cha-stat__value">{fa(total.revenue)}</span>
          <span className="cha-stat__label">درآمد (تومان)</span>
        </div>
        <div className="cha-stat">
          <span className="cha-stat__value">{fa(total.checkins)}</span>
          <span className="cha-stat__label">ورود موفق</span>
        </div>
      </section>

      <section className="cha-section" aria-label="جدول کانال‌ها">
        <h2 className="cha-h2">جدول کانال‌ها</h2>
        {snapshot.rows.length === 0 ? (
          <p className="cha-empty">هنوز کانالی ثبت نشده است.</p>
        ) : (
          <div className="cha-table-wrap">
            <table className="cha-table">
              <thead>
                <tr>
                  <th scope="col">کانال</th>
                  <th scope="col">دستگیره</th>
                  <th scope="col" className="cha-num">پلن</th>
                  <th scope="col" className="cha-num">نوبت</th>
                  <th scope="col" className="cha-num">درخواست باز</th>
                  <th scope="col" className="cha-num">سفارش قطعی</th>
                  <th scope="col" className="cha-num">درآمد (تومان)</th>
                  <th scope="col" className="cha-num">ورود موفق</th>
                </tr>
              </thead>
              <tbody>
                {snapshot.rows.map((r) => (
                  <tr key={r.channelId}>
                    <th scope="row" className="cha-cell-name">{r.name}</th>
                    <td className="cha-cell-handle" dir="ltr">{r.handle}</td>
                    <td className="cha-num">{fa(r.planCount)}</td>
                    <td className="cha-num">{fa(r.occurrenceCount)}</td>
                    <td className="cha-num">{fa(r.openRequestCount)}</td>
                    <td className="cha-num">{fa(r.paidOrderCount)}</td>
                    <td className="cha-num">{fa(r.revenueTomans)}</td>
                    <td className="cha-num">{fa(r.checkedInCount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="cha-section" aria-label="قیف مشارکت">
        <h2 className="cha-h2">قیف مشارکت</h2>
        <ol className="cha-funnel">
          {snapshot.funnel.map((stage, i) => (
            <li className="cha-funnel__step" key={stage.stage_fa}>
              <span className="cha-funnel__idx">{fa(i + 1)}</span>
              <span className="cha-funnel__stage">{stage.stage_fa}</span>
              <span className="cha-funnel__count">{fa(stage.count)}</span>
            </li>
          ))}
        </ol>
      </section>

      <p className="cha-note">
        این اعداد از دادهٔ نمونه ساخته می‌شوند، نه تراکنش واقعی. مرحلهٔ «نمایش/کلیک» عمداً در قیف
        نیامده چون هنوز event store وجود ندارد — نه ساختگی، نه حذف خاموش. خروجی CSV همان دادهٔ
        دمو را بازتولید می‌کند.
      </p>
    </div>
  );
}
