"use client";

import { useState } from "react";
import type {
  AdminReport,
  AdminMetricGroup,
  AttentionItem,
  ConversionRow,
  EditorialRow,
  LeagueRow,
  VideoRow,
} from "@planchie/core";

/**
 * ReportsAdmin — the report builder surface. Everything arrives from the server
 * (page.tsx → buildAdminReport); the client only renders and triggers CSV
 * downloads through the role-gated export route.
 */

const fa = (n: number) => n.toLocaleString("fa-IR");

const dateFa = (iso: string) =>
  new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));

const STATE_LABEL: Record<string, string> = {
  data: "داده",
  zero: "صفر واقعی",
  no_data: "بدون داده",
  error: "خطا",
  no_permission: "بدون مجوز",
};

const STATUS_FA: Record<string, string> = {
  draft: "پیش‌نویس",
  submitted: "در انتظار بررسی",
  approved: "تأییدشده",
  published: "منتشرشده",
  rejected: "ردشده",
  stopped: "متوقف‌شده",
  private: "خصوصی",
  revoked: "لغوشده",
  ready: "آماده",
  processing: "در حال پردازش",
  failed: "ناموفق",
  uploading: "در حال بارگذاری",
  active: "فعال",
  registration: "ثبت‌نام",
  submission_closed: "بسته‌شده",
  judging: "داوری",
  appeal: "اعتراض",
  final: "نهایی",
};

const ATTENTION_LABEL: Record<string, string> = {
  article_review: "مطلب در انتظار بررسی",
  video_failed: "ویدئوی ناموفق",
  memory_review: "خاطرهٔ در انتظار بررسی",
  league_appeal: "اعتراض باز در لیگ",
};

type TabKey = "overview" | "conversion" | "editorial" | "league" | "video" | "memory" | "rules";

const TABS: { key: TabKey; label: string }[] = [
  { key: "overview", label: "نمای کلی" },
  { key: "conversion", label: "تبدیل" },
  { key: "editorial", label: "تحریریه" },
  { key: "league", label: "لیگ‌ها" },
  { key: "video", label: "ویدئو" },
  { key: "memory", label: "خاطرات" },
  { key: "rules", label: "فرمول‌ها و قواعد" },
];

function MetricCard({ group }: { group: AdminMetricGroup }) {
  return (
    <article className={`rpt-group rpt-group--${group.color}`}>
      <h3 className="rpt-group__title">{group.label}</h3>
      <ul className="rpt-metrics">
        {group.metrics.map((metric) => (
          <li key={metric.key} className="rpt-metric">
            <span className="rpt-metric__value">
              {fa(metric.value)}
              {metric.unit ? <span className="rpt-metric__unit">{metric.unit}</span> : null}
            </span>
            <span className="rpt-metric__label">{metric.label}</span>
            <span className={`rpt-state rpt-state--${metric.state}`}>{STATE_LABEL[metric.state]}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}

function AttentionList({ items }: { items: AttentionItem[] }) {
  if (items.length === 0) {
    return <p className="rpt-empty">چیزی در انتظار رسیدگی نیست.</p>;
  }
  return (
    <ul className="rpt-attention">
      {items.map((item, i) => (
        <li key={`${item.kind}-${i}`} className="rpt-attention__item">
          <span className={`rpt-attention__dot rpt-attention__dot--${item.kind}`} aria-hidden="true" />
          <div className="rpt-attention__body">
            <a href={item.href} className="rpt-attention__title">
              {ATTENTION_LABEL[item.kind] ?? item.label}
            </a>
            <span className="rpt-attention__detail">{item.detail}</span>
          </div>
          <span className="rpt-attention__time">{dateFa(item.createdAt)}</span>
        </li>
      ))}
    </ul>
  );
}

function Table({ headers, children }: { headers: string[]; children: React.ReactNode }) {
  return (
    <div className="rpt-table-wrap">
      <table className="rpt-table">
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

const EXPORT_DOMAINS = [
  { domain: "conversion", label: "تبدیل" },
  { domain: "editorial", label: "تحریریه" },
  { domain: "league", label: "لیگ‌ها" },
  { domain: "video", label: "ویدئو" },
];

export function ReportsAdmin({ report, isDev }: { report: AdminReport; isDev: boolean }) {
  const [tab, setTab] = useState<TabKey>("overview");
  const [exporting, setExporting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function downloadCsv(domain: string) {
    setExporting(domain);
    setError(null);
    try {
      const res = await fetch(`/api/admin/reports/export?domain=${encodeURIComponent(domain)}`, {
        method: "GET",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message_fa?: string };
        setError(typeof body.message_fa === "string" ? body.message_fa : "خطا در ساخت خروجی.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `report-${domain}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError("ارتباط با سرور برقرار نشد.");
    } finally {
      setExporting(null);
    }
  }

  return (
    <div className="rpt">
      <header className="rpt-head">
        <h1 className="rpt-title">گزارش‌ساز</h1>
        <p className="rpt-sub">
          شاخص‌های گروه‌بندی‌شده با چهار وضعیت متمایز (داده، صفر واقعی، بدون داده، خطا) — هر عدد به رکورد
          سازنده‌اش وصل است.
        </p>
        <div className="rpt-bar">
          <span className="rpt-chip rpt-chip--demo">نمونه/توسعه</span>
          <span className="rpt-chip">
            آخرین داده:{" "}
            {new Intl.DateTimeFormat("fa-IR", { dateStyle: "short", timeStyle: "medium" }).format(
              new Date(report.asOf),
            )}
          </span>
          <a className="rpt-back" href="/admin">
            همهٔ ماژول‌ها
          </a>
        </div>
      </header>

      {error ? (
        <p className="rpt-error" role="alert">
          {error}
        </p>
      ) : null}

      <nav className="rpt-tabs" aria-label="بخش‌های گزارش">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            className={`rpt-tab${tab === t.key ? " rpt-tab--active" : ""}`}
            aria-current={tab === t.key ? "page" : undefined}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {tab === "overview" ? (
        <>
          <section className="rpt-section" aria-label="امروز به رسیدگی نیاز دارد">
            <h2 className="rpt-h2">امروز به رسیدگی نیاز دارد</h2>
            <AttentionList items={report.attention} />
          </section>
          <section className="rpt-section" aria-label="شاخص‌های گروه‌بندی‌شده">
            <h2 className="rpt-h2">شاخص‌ها</h2>
            <div className="rpt-grid">
              {report.groups.map((g) => (
                <MetricCard key={g.key} group={g} />
              ))}
            </div>
          </section>
        </>
      ) : null}

      {tab === "conversion" ? (
        <section className="rpt-section" aria-label="گزارش تبدیل">
          <h2 className="rpt-h2">تبدیل مجله به پلن</h2>
          {report.conversion.length === 0 ? (
            <p className="rpt-empty">هنوز مطلب منتشرشده‌ای نیست.</p>
          ) : (
            <Table headers={["مطلب", "خوانندهٔ یکتا", "سازندهٔ پیش‌نویس", "منتشرکنندهٔ پلن", "نرخ", "وضعیت"]}>
              {report.conversion.map((r) => (
                <ConversionRowView key={r.articleId} row={r} />
              ))}
            </Table>
          )}
        </section>
      ) : null}

      {tab === "editorial" ? (
        <section className="rpt-section" aria-label="گزارش تحریریه">
          <h2 className="rpt-h2">مطالب تحریریه</h2>
          {report.editorial.length === 0 ? (
            <p className="rpt-empty">هنوز مطلبی نیست.</p>
          ) : (
            <Table headers={["عنوان", "وضعیت", "جهان", "نسخه", "آخرین به‌روزرسانی"]}>
              {report.editorial.map((r) => (
                <EditorialRowView key={r.slug} row={r} />
              ))}
            </Table>
          )}
        </section>
      ) : null}

      {tab === "league" ? (
        <section className="rpt-section" aria-label="گزارش لیگ‌ها">
          <h2 className="rpt-h2">فصل‌های لیگ</h2>
          {report.leagues.length === 0 ? (
            <p className="rpt-empty">هنوز فصلی نیست.</p>
          ) : (
            <Table headers={["فصل", "مرحله", "نسخهٔ قواعد", "اعضا", "اثر در انتظار", "امتیاز"]}>
              {report.leagues.map((r) => (
                <LeagueRowView key={r.slug} row={r} />
              ))}
            </Table>
          )}
        </section>
      ) : null}

      {tab === "video" ? (
        <section className="rpt-section" aria-label="گزارش ویدئو" id="video">
          <h2 className="rpt-h2">ویدئوها</h2>
          {report.videos.length === 0 ? (
            <p className="rpt-empty">هنوز ویدئویی نیست.</p>
          ) : (
            <Table headers={["ویدئو", "نوع", "وضعیت رسانه", "منتشرشده", "تلاش مجدد", "دلیل خطا"]}>
              {report.videos.map((r) => (
                <VideoRowView key={r.slug} row={r} />
              ))}
            </Table>
          )}
        </section>
      ) : null}

      {tab === "memory" ? (
        <section className="rpt-section" aria-label="گزارش خاطرات">
          <h2 className="rpt-h2">خاطرات (شمارش تجمیعی)</h2>
          {report.memoryStatus.length === 0 ? (
            <p className="rpt-empty">هنوز خاطره‌ای نیست.</p>
          ) : (
            <Table headers={["وضعیت", "تعداد"]}>
              {report.memoryStatus.map((r) => (
                <tr key={r.status}>
                  <td>{STATUS_FA[r.status] ?? r.status}</td>
                  <td className="rpt-num">{fa(r.count)}</td>
                </tr>
              ))}
            </Table>
          )}
          <p className="rpt-note">
            خاطرات خصوصی فقط به صورت شمارش تجمیعی نمایش داده می‌شوند؛ متن خصوصی هیچ‌گاه وارد گزارش نمی‌شود.
          </p>
        </section>
      ) : null}

      {tab === "rules" ? (
        <section className="rpt-section" aria-label="فرمول‌ها و قواعد">
          <h2 className="rpt-h2">فرمول‌ها و قواعد</h2>
          <div className="rpt-rule">
            <h3 className="rpt-rule__title">نرخ تبدیل مجله به پلن</h3>
            <p className="rpt-rule__formula" dir="ltr">
              conversion = planPublishers ÷ uniqueReaders
            </p>
            <ul className="rpt-rule__list">
              <li>
                پنجرهٔ انتساب: <strong>{fa(report.attributionWindowDays)} روز</strong> (بازهٔ قابل تنظیم).
              </li>
              <li>
                «خوانندهٔ یکتا» فعلاً از رویدادهای قابل انتساب پلن‌ساز برآورد می‌شود؛ خط لولهٔ کامل رویداد
                مطالعه در فاز R3+ می‌آید.
              </li>
              <li>نرخ تنها پس از کامل شدن پنجرهٔ انتساب گزارش می‌شود؛ قبل از آن صادقانه «در حال تکمیل» است.</li>
            </ul>
          </div>
          <div className="rpt-rule">
            <h3 className="rpt-rule__title">قواعد لیگ‌ها (نسخه‌دار)</h3>
            <p className="rpt-rule__body">
              قواعد هر فصل لیگ نسخه‌دار و پس از شروع فصل منجمد است؛ تغییر پس از شروع، دلیلِ ثبت‌شده می‌خواهد و
              نسخه را افزایش می‌دهد. امتیاز مأموریت‌ها و سقف روزانه در همان نسخهٔ قواعد ثبت می‌شود.
            </p>
          </div>
        </section>
      ) : null}

      <section className="rpt-section" aria-label="خروجی CSV">
        <h2 className="rpt-h2">خروجی CSV</h2>
        <div className="rpt-export">
          {EXPORT_DOMAINS.map((d) => (
            <button
              key={d.domain}
              type="button"
              className="rpt-export__btn"
              disabled={exporting === d.domain}
              onClick={() => downloadCsv(d.domain)}
            >
              {exporting === d.domain ? "در حال ساخت…" : `خروجی ${d.label}`}
            </button>
          ))}
        </div>
        <p className="rpt-note">
          خروجی با UTF-8 و BOM ساخته می‌شود تا فارسی درست نمایش داده شود؛ سلول‌هایی که با «=»، «+»، «-» یا «@»
          شروع می‌شوند خنثی می‌شوند تا در صفحه‌گسترده به فرمول تبدیل نشوند.
        </p>
      </section>

      {!isDev ? null : (
        <p className="rpt-note">این گزارش روی دادهٔ نمونهٔ توسعه محاسبه می‌شود، نه دادهٔ واقعی.</p>
      )}
    </div>
  );
}

function ConversionRowView({ row }: { row: ConversionRow }) {
  return (
    <tr>
      <td className="rpt-cell-name">{row.articleTitle}</td>
      <td className="rpt-num">{fa(row.uniqueReaders)}</td>
      <td className="rpt-num">{fa(row.draftCreators)}</td>
      <td className="rpt-num">{fa(row.planPublishers)}</td>
      <td className="rpt-num">
        {row.conversionRatePct === null ? "—" : `٪${fa(row.conversionRatePct)}`}
      </td>
      <td>{row.note ?? "—"}</td>
    </tr>
  );
}

function EditorialRowView({ row }: { row: EditorialRow }) {
  return (
    <tr>
      <td className="rpt-cell-name">
        {row.title}
        <span className="rpt-cell-id" dir="ltr">
          {row.slug}
        </span>
      </td>
      <td>{STATUS_FA[row.status] ?? row.status}</td>
      <td>{row.world ?? "—"}</td>
      <td className="rpt-num">{fa(row.versionNo)}</td>
      <td>{dateFa(row.updatedAt)}</td>
    </tr>
  );
}

function LeagueRowView({ row }: { row: LeagueRow }) {
  return (
    <tr>
      <td className="rpt-cell-name">
        {row.title}
        <span className="rpt-cell-id" dir="ltr">
          {row.slug}
        </span>
      </td>
      <td>{STATUS_FA[row.stage] ?? row.stage}</td>
      <td className="rpt-num">{fa(row.rulesVersion)}</td>
      <td className="rpt-num">{fa(row.memberCount)}</td>
      <td className="rpt-num">{fa(row.pendingSubmissions)}</td>
      <td className="rpt-num">{fa(row.totalPoints)}</td>
    </tr>
  );
}

function VideoRowView({ row }: { row: VideoRow }) {
  return (
    <tr>
      <td className="rpt-cell-name">
        {row.title}
        <span className="rpt-cell-id" dir="ltr">
          {row.slug}
        </span>
      </td>
      <td>{row.kind === "short" ? "کوتاه" : "بلند"}</td>
      <td>{STATUS_FA[row.mediaStatus] ?? row.mediaStatus}</td>
      <td>{row.published ? "بله" : "خیر"}</td>
      <td className="rpt-num">{fa(row.retryCount)}</td>
      <td>{row.failedReason ?? "—"}</td>
    </tr>
  );
}
