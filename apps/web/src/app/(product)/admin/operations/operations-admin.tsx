"use client";

import { useRouter } from "next/navigation";
import type { OperationsSnapshot } from "@planchie/core";

/**
 * OperationsAdmin — platform operations center «همین الان چه خبره؟».
 *
 * The snapshot is computed on the server (see page.tsx) from the demo
 * readmodel and passed down as props, so this client component never imports
 * server-only modules. Honest by construction: the numbers are labelled
 * «نمونه/توسعه» and the connection status reads «دادهٔ دمو» until the live
 * SSE stream is wired to a real database.
 */

const fa = (n: number) => n.toLocaleString("fa-IR");

const SEVERITY_FA = {
  critical: "بحرانی",
  warning: "هشدار",
  info: "اطلاع",
} as const;

export function OperationsAdmin({ snapshot }: { snapshot: OperationsSnapshot }) {
  const router = useRouter();

  const stats = [
    { label: "نوبت در جریان", value: snapshot.inProgressOccurrences },
    { label: "در آستانهٔ شروع", value: snapshot.aboutToStartOccurrences },
    { label: "درخواست باز", value: snapshot.openJoinRequests },
    {
      label: "قدیمی‌ترین درخواست باز",
      value: snapshot.oldestOpenRequestAgeMinutes === null ? "—" : `${fa(snapshot.oldestOpenRequestAgeMinutes)} دقیقه`,
    },
    { label: "نگهداشت منقضی", value: snapshot.expiredHolds },
    { label: "نگهداشت نزدیک انقضا", value: snapshot.holdsNearExpiry },
    { label: "سفارش قطعی", value: snapshot.paidOrders },
    { label: "مبلغ تأییدشده", value: `${fa(snapshot.paidAmountTomans)} تومان` },
    { label: "بلیت صادرشده", value: snapshot.issuedTickets },
    { label: "ورود موفق", value: snapshot.checkedInTickets },
  ];

  return (
    <div className="ops">
      <header className="ops-head">
        <h1 className="ops-title">همین الان چه خبره؟</h1>
        <p className="ops-sub">
          نمای سراسری عملیات پلتفرم — نوبت‌ها، درخواست‌ها، سفارش‌ها، بلیت‌ها و ورود.
        </p>
      </header>

      <div className="ops-bar">
        <span className="ops-chip ops-chip--demo">نمونه/توسعه</span>
        <span className="ops-chip">وضعیت اتصال: دادهٔ دمو</span>
        <span className="ops-chip">شهر: تهران</span>
        <span className="ops-chip">محیط: توسعه</span>
        <span className="ops-chip">
          آخرین داده: {new Intl.DateTimeFormat("fa-IR", { dateStyle: "short", timeStyle: "medium" }).format(new Date(snapshot.asOf))}
        </span>
        <button className="ops-refresh" type="button" onClick={() => router.refresh()}>
          به‌روزرسانی
        </button>
        <a className="ops-refresh ops-refresh--ghost" href="/admin/channels">
          کانال‌ها
        </a>
        <a className="ops-refresh ops-refresh--ghost" href="/admin/discovery">
          محتوای کشف
        </a>
      </div>

      <section className="ops-grid" aria-label="آمار عملیات">
        {stats.map((s) => (
          <div className="ops-stat" key={s.label}>
            <span className="ops-stat__value">{s.value}</span>
            <span className="ops-stat__label">{s.label}</span>
          </div>
        ))}
      </section>

      <section className="ops-section" aria-label="هشدارها">
        <h2 className="ops-h2">هشدارها و صف‌های اولویت</h2>
        {snapshot.signals.length === 0 ? (
          <p className="ops-empty">در حال حاضر هشداری نیست.</p>
        ) : (
          <ul className="ops-signals">
            {snapshot.signals.map((sig) => (
              <li key={sig.id} className={`ops-signal ops-signal--${sig.severity}`}>
                <span className="ops-signal__count">{fa(sig.count)}</span>
                <div className="ops-signal__body">
                  <span className="ops-signal__title">
                    {sig.title_fa}
                    <em className="ops-signal__sev">{SEVERITY_FA[sig.severity]}</em>
                  </span>
                  <span className="ops-signal__detail">{sig.detail_fa}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="ops-note">
        این اعداد از دادهٔ نمونه ساخته می‌شوند، نه تراکنش واقعی. جریان زندهٔ رویداد (SSE با
        snapshot اولیه، cursor و بازیابی قطع) هنوز متصل نشده و به محض اتصال دیتابیس واقعی،
        برچسب «به‌روزرسانی با تأخیر» جایگزین «دادهٔ دمو» می‌شود.
      </p>
    </div>
  );
}
