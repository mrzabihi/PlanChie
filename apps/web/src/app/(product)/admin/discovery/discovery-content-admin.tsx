"use client";

import { useRouter } from "next/navigation";
import type { DiscoveryContentSnapshot } from "@planchie/core";

const fa = (n: number) => n.toLocaleString("fa-IR");

const DELIVERY_FA: Record<string, string> = {
  onsite: "حضوری",
  online: "آنلاین",
  hybrid: "ترکیبی",
};

const PRICE_FA: Record<string, string> = {
  free: "رایگان",
  paid: "پولی",
};

const WORLD_FA: Record<string, string> = {
  آرامش: "آرامش",
  ماجرا: "ماجرا",
  طعم: "طعم",
  فرهنگ: "فرهنگ",
  یادگیری: "یادگیری",
  شب: "شب",
};

export function DiscoveryContentAdmin({ snapshot }: { snapshot: DiscoveryContentSnapshot }) {
  const router = useRouter();

  return (
    <div className="dca">
      <header className="dca-head">
        <h1 className="dca-title">محتوای کشف</h1>
        <p className="dca-sub">
          عملیات محتوای کشف مکان/زمان — ایدهٔ روز، مناسبت، مقصد و میان‌بر زمانی.
        </p>
      </header>

      <div className="dca-bar">
        <span className="dca-chip dca-chip--demo">نمونه/توسعه</span>
        <span className="dca-chip">اتصال: دادهٔ دمو (PG متصل نیست)</span>
        <span className="dca-chip">محیط: توسعه</span>
        <span className="dca-chip">
          آخرین داده:{" "}
          {new Intl.DateTimeFormat("fa-IR", { dateStyle: "short", timeStyle: "medium" }).format(
            new Date(snapshot.asOf),
          )}
        </span>
        <button className="dca-refresh" type="button" onClick={() => router.refresh()}>
          به‌روزرسانی
        </button>
        <a className="dca-refresh" href="/admin/operations">
          مرکز عملیات
        </a>
      </div>

      <p className="dca-note" role="note">
        ویرایش محتوا (ایدهٔ روز، مناسبت، ترتیب تصویر، مقصد، میان‌بر زمانی) و صف بررسی مکان هنوز به
        انبار قابل‌نوشتن متصل نیست — این صفحه فقط وضعیت فعلی را صادقانه نشان می‌دهد، نه قابلیتی که
        هنوز ساخته نشده است.
      </p>

      <section className="dca-stats" aria-label="آمار محتوا">
        <div className="dca-stat">
          <span className="dca-stat__v">{fa(snapshot.total)}</span>
          <span className="dca-stat__l">آیتم کشف</span>
        </div>
        <div className="dca-stat">
          <span className="dca-stat__v">{fa(snapshot.liveCount)}</span>
          <span className="dca-stat__l">زنده</span>
        </div>
        <div className="dca-stat">
          <span className="dca-stat__v">{fa(snapshot.byDelivery.onsite)}</span>
          <span className="dca-stat__l">حضوری</span>
        </div>
        <div className="dca-stat">
          <span className="dca-stat__v">{fa(snapshot.byDelivery.online)}</span>
          <span className="dca-stat__l">آنلاین</span>
        </div>
        <div className="dca-stat">
          <span className="dca-stat__v">{fa(snapshot.byDelivery.hybrid)}</span>
          <span className="dca-stat__l">ترکیبی</span>
        </div>
        <div className="dca-stat">
          <span className="dca-stat__v">{fa(snapshot.byPrice.free)}</span>
          <span className="dca-stat__l">رایگان</span>
        </div>
        <div className="dca-stat">
          <span className="dca-stat__v">{fa(snapshot.byPrice.paid)}</span>
          <span className="dca-stat__l">پولی</span>
        </div>
      </section>

      <div className="dca-worlds" aria-label="پراکندگی جهان‌ها">
        {Object.entries(snapshot.byWorld).map(([w, n]) => (
          <span key={w} className="dca-world">
            {WORLD_FA[w] ?? w} · {fa(n)}
          </span>
        ))}
      </div>

      <div className="dca-table-wrap" role="table" aria-label="فهرست محتوای کشف">
        <div className="dca-row dca-row--head" role="row">
          <span role="columnheader">عنوان</span>
          <span role="columnheader">جهان</span>
          <span role="columnheader">روش حضور</span>
          <span role="columnheader">قیمت</span>
          <span role="columnheader">وضعیت</span>
          <span role="columnheader">منبع</span>
        </div>
        {snapshot.items.map((p) => (
          <div key={p.id} className="dca-row" role="row">
            <span role="cell" className="dca-cell--title">
              {p.title}
            </span>
            <span role="cell">{p.world ? (WORLD_FA[p.world] ?? p.world) : "—"}</span>
            <span role="cell">{DELIVERY_FA[p.deliveryMode]}</span>
            <span role="cell">{PRICE_FA[p.priceModel]}</span>
            <span role="cell">
              {p.live ? <em className="dca-live">زنده</em> : "—"}
            </span>
            <span role="cell" className="dca-cell--muted">
              {p.source}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
