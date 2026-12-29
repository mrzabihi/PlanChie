import { requirePermission } from "@/lib/admin/guard";
import { bridgeGet } from "@/lib/admin/bridge";
import { PageHeader } from "@/components/ui/page-header";
import { KpiCard } from "@/components/ui/kpi-card";
import { DeltaBadge } from "@/components/ui/delta-badge";
import { ExportMenu } from "@/components/ui/export-menu";
import { EmptyState, Notice } from "@/components/ui/states";
import { DonutChart, StackedBar, MetricBars, AreaChart } from "@/components/ui/charts";

export const metadata = { title: "تحلیل و روند" };
export const dynamic = "force-dynamic";

interface BiDelta {
  current: number;
  previous: number;
  pct: number | null;
}

interface BiSnapshot {
  asOf: string;
  devMode: boolean;
  range: { days: number; from: string; to: string };
  series: Array<{ date: string; users: number; plans: number; checkIns: number; stamps: number; ratings: number }>;
  totals: { users: number; plans: number; checkIns: number; stamps: number; ratings: number };
  previousTotals: { users: number; plans: number; checkIns: number; stamps: number; ratings: number };
  deltas: { users: BiDelta; plans: BiDelta; checkIns: BiDelta; stamps: BiDelta; ratings: BiDelta };
  northStar: { value: number; windowDays: number; perWeek: number };
  pipeline: Array<{ key: string; label: string; count: number; share: number }>;
  money: { instrumented: boolean; reason: string | null };
}

interface OverviewSnapshot {
  planStatus: Array<{ key: string; count: number }>;
  planWorlds: Array<{ key: string; count: number }>;
  planPricing: Array<{ key: string; count: number }>;
  planVisibility: Array<{ key: string; count: number }>;
  ratingsByIdentity: Array<{ key: string; count: number }>;
  userRoles: Array<{ key: string; count: number }>;
}

const RANGES = [
  { days: 7, label: "۷ روز" },
  { days: 30, label: "۳۰ روز" },
  { days: 90, label: "۹۰ روز" },
];

const WORLD_LABELS: Record<string, string> = {
  nature: "طبیعت",
  food: "غذا",
  art: "هنر",
  sport: "ورزش",
  culture: "فرهنگ",
  nightlife: "شب‌گردی",
  learning: "یادگیری",
  wellness: "سلامت",
};

const STATUS_LABELS: Record<string, string> = {
  draft: "پیش‌نویس",
  pending_review: "در انتظار بازبینی",
  approved: "تأییدشده",
  published: "منتشرشده",
  rejected: "ردشده",
  archived: "بایگانی",
  cancelled: "لغوشده",
};

const IDENTITY_LABELS: Record<string, string> = {
  experience: "تجربه",
  organizer: "برگزارکننده",
  group: "گروه",
};

const ROLE_LABELS: Record<string, string> = {
  user: "کاربر",
  curator: "کیوریتور",
  admin: "مدیر",
  super_admin: "مدیر ارشد",
};

const PRICING_LABELS: Record<string, string> = {
  free: "رایگان",
  paid: "پولی",
};

const VISIBILITY_LABELS: Record<string, string> = {
  public: "عمومی",
  private: "خصوصی",
};

function label(map: Record<string, string>, key: string): string {
  return map[key] ?? key;
}

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  await requirePermission("admin.report.read");

  const params = await searchParams;
  const requested = Number(params.days ?? "30");
  const days = [7, 30, 90].includes(requested) ? requested : 30;

  const [biResult, overviewResult] = await Promise.all([
    bridgeGet<BiSnapshot>(`/api/internal/admin/bi?days=${days}`),
    bridgeGet<OverviewSnapshot>("/api/internal/admin/overview"),
  ]);

  if (!biResult.ok) {
    return (
      <>
        <PageHeader title="تحلیل و روند" description="روند رشد پلتفرم از دادهٔ واقعی" />
        <Notice tone="warn">{biResult.message_fa}</Notice>
      </>
    );
  }

  const { series, totals, deltas, northStar, money, range, asOf, devMode } = biResult.data;
  const overview = overviewResult.ok ? overviewResult.data : null;
  // devMode false means the DB-backed readmodel is not wired: the zeros are
  // "no data received", not a measured zero. Render null so the card says so.
  const metric = (n: number): number | null => (devMode ? n : null);

  const hasAnyData =
    totals.users > 0 || totals.plans > 0 || totals.checkIns > 0 || totals.stamps > 0 || totals.ratings > 0;

  const worldData = (overview?.planWorlds ?? [])
    .filter((w) => w.count > 0)
    .map((w) => ({ label: label(WORLD_LABELS, w.key), value: w.count }));

  const statusData = (overview?.planStatus ?? [])
    .filter((s) => s.count > 0)
    .map((s) => ({ label: label(STATUS_LABELS, s.key), value: s.count }));

  const identityData = (overview?.ratingsByIdentity ?? [])
    .filter((r) => r.count > 0)
    .map((r) => ({ label: label(IDENTITY_LABELS, r.key), value: r.count }));

  const roleData = (overview?.userRoles ?? [])
    .filter((r) => r.count > 0)
    .map((r) => ({ label: label(ROLE_LABELS, r.key), value: r.count }));

  const pricingData = (overview?.planPricing ?? [])
    .filter((p) => p.count > 0)
    .map((p) => ({ label: label(PRICING_LABELS, p.key), value: p.count }));

  const visibilityData = (overview?.planVisibility ?? [])
    .filter((v) => v.count > 0)
    .map((v) => ({ label: label(VISIBILITY_LABELS, v.key), value: v.count }));

  return (
    <>
      <PageHeader
        title="تحلیل و روند"
        description="روند روزانه، ترکیب پلن‌ها، و ستارهٔ شمالی؛ هر عدد از دادهٔ واقعی محاسبه می‌شود"
        actions={
          <div className="page-head__actions">
            <div className="range-switch" role="group" aria-label="بازهٔ زمانی">
              {RANGES.map((r) => (
                <a
                  key={r.days}
                  href={`/analytics?days=${r.days}`}
                  className={r.days === days ? "range-switch__item is-active" : "range-switch__item"}
                  aria-current={r.days === days ? "true" : undefined}
                >
                  {r.label}
                </a>
              ))}
            </div>
            <ExportMenu resource="analytics" />
          </div>
        }
      />

      {/* North Star؛ the single metric the product is steered by. */}
      <section className="panel north-star" aria-label="ستارهٔ شمالی">
        <div className="north-star__body">
          <div className="north-star__text">
            <p className="north-star__label">ستارهٔ شمالی · مشارکت‌های تأییدشدهٔ تکمیل‌شده در هفته</p>
            <p className="north-star__hint">
              شمارش ورودهای تأییدشدهٔ سرور در {northStar.windowDays.toLocaleString("fa-IR")} روز گذشته
            </p>
          </div>
          <p className="north-star__value">{northStar.value.toLocaleString("fa-IR")}</p>
        </div>
      </section>

      {!hasAnyData && (
        <Notice>
          در بازهٔ {range.days.toLocaleString("fa-IR")} روز گذشته رویدادی ثبت نشده است. با ساخت پلن،
          ورود کاربر یا ثبت حضور، این نمودارها خودکار پر می‌شوند
        </Notice>
      )}

      <div className="kpi-grid kpi-grid--five" style={{ marginTop: 20 }}>
        <KpiCard
          label="کاربران جدید"
          value={metric(totals.users)}
          foot={`دورهٔ قبل: ${deltas.users.previous.toLocaleString("fa-IR")}`}
          definition={`حساب‌های ساخته‌شده در ${range.days.toLocaleString("fa-IR")} روز گذشته`}
        />
        <KpiCard
          label="پلن‌های جدید"
          value={metric(totals.plans)}
          foot={`دورهٔ قبل: ${deltas.plans.previous.toLocaleString("fa-IR")}`}
          definition={`پلن‌های ساخته‌شده در ${range.days.toLocaleString("fa-IR")} روز گذشته`}
        />
        <KpiCard
          label="حضورهای تأییدشده"
          value={metric(totals.checkIns)}
          foot={`دورهٔ قبل: ${deltas.checkIns.previous.toLocaleString("fa-IR")}`}
          definition={`ورودهای تأییدشدهٔ سرور در ${range.days.toLocaleString("fa-IR")} روز گذشته`}
        />
        <KpiCard
          label="مهرهای گذرنامه"
          value={metric(totals.stamps)}
          foot={`دورهٔ قبل: ${deltas.stamps.previous.toLocaleString("fa-IR")}`}
          definition={`مهرهای صادرشده در ${range.days.toLocaleString("fa-IR")} روز گذشته`}
        />
        <KpiCard
          label="امتیازهای ثبت‌شده"
          value={metric(totals.ratings)}
          foot={`دورهٔ قبل: ${deltas.ratings.previous.toLocaleString("fa-IR")}`}
          definition={`امتیازهای ثبت‌شده در ${range.days.toLocaleString("fa-IR")} روز گذشته`}
        />
      </div>

      {/* Trend area charts؛ the daily pulse of the platform. */}
      <div className="grid-2" style={{ marginTop: 20 }}>
        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>کاربران جدید</h2>
              <p>
                تغییر نسبت به دورهٔ قبل:{" "}
                <DeltaBadge pct={deltas.users.pct} current={deltas.users.current} previous={deltas.users.previous} />
              </p>
            </div>
          </div>
          <AreaChart label="کاربران جدید در روز" unit="کاربر" points={series.map((p) => ({ date: p.date, value: p.users }))} />
        </section>

        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>پلن‌های جدید</h2>
              <p>
                تغییر نسبت به دورهٔ قبل:{" "}
                <DeltaBadge pct={deltas.plans.pct} current={deltas.plans.current} previous={deltas.plans.previous} />
              </p>
            </div>
          </div>
          <AreaChart label="پلن‌های جدید در روز" unit="پلن" points={series.map((p) => ({ date: p.date, value: p.plans }))} />
        </section>
      </div>

      <div className="grid-2" style={{ marginTop: 20 }}>
        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>حضورهای تأییدشده</h2>
              <p>
                تغییر نسبت به دورهٔ قبل:{" "}
                <DeltaBadge pct={deltas.checkIns.pct} current={deltas.checkIns.current} previous={deltas.checkIns.previous} />
              </p>
            </div>
          </div>
          <AreaChart label="حضورهای تأییدشده در روز" unit="حضور" points={series.map((p) => ({ date: p.date, value: p.checkIns }))} />
        </section>

        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>مهرهای گذرنامه</h2>
              <p>
                تغییر نسبت به دورهٔ قبل:{" "}
                <DeltaBadge pct={deltas.stamps.pct} current={deltas.stamps.current} previous={deltas.stamps.previous} />
              </p>
            </div>
          </div>
          <AreaChart label="مهرهای گذرنامه در روز" unit="مهر" points={series.map((p) => ({ date: p.date, value: p.stamps }))} />
        </section>
      </div>

      {/* Composition؛ donut + skyline + stacked. */}
      <div className="grid-2" style={{ marginTop: 20 }}>
        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>ترکیب پلن‌ها بر اساس دنیا</h2>
              <p>توزیع پلن‌ها در دنیاهای تجربه</p>
            </div>
          </div>
          {worldData.length === 0 ? (
            <EmptyState title="پلنی ثبت نشده" description="پس از ساخت اولین پلن، ترکیب دنیاها اینجا نمایش داده می‌شود" />
          ) : (
            <DonutChart data={worldData} centerLabel="پلن" />
          )}
        </section>

        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>وضعیت پلن‌ها</h2>
              <p>عکس لحظه‌ای از وضعیت فعلی پلن‌ها</p>
            </div>
          </div>
          {statusData.length === 0 ? (
            <EmptyState title="پلنی ثبت نشده" description="پس از ساخت اولین پلن، توزیع وضعیت اینجا نمایش داده می‌شود" />
          ) : (
            <StackedBar data={statusData} unit="پلن" />
          )}
        </section>
      </div>

      <div className="grid-2" style={{ marginTop: 20 }}>
        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>رایگان در برابر پولی</h2>
              <p>ترکیب پلن‌ها بر اساس مدل قیمت</p>
            </div>
          </div>
          {pricingData.length === 0 ? (
            <EmptyState title="پلنی ثبت نشده" description="پس از ساخت اولین پلن، ترکیب قیمت اینجا نمایش داده می‌شود" />
          ) : (
            <DonutChart data={pricingData} centerLabel="پلن" />
          )}
        </section>

        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>عمومی در برابر خصوصی</h2>
              <p>ترکیب پلن‌ها بر اساس سطح دسترسی</p>
            </div>
          </div>
          {visibilityData.length === 0 ? (
            <EmptyState title="پلنی ثبت نشده" description="پس از ساخت اولین پلن، ترکیب دسترسی اینجا نمایش داده می‌شود" />
          ) : (
            <StackedBar data={visibilityData} unit="پلن" />
          )}
        </section>
      </div>

      <div className="grid-2" style={{ marginTop: 20 }}>
        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>امتیازها بر اساس هویت</h2>
              <p>سه هویت مستقل امتیاز؛ هرگز با هم جمع نمی‌شوند</p>
            </div>
          </div>
          {identityData.length === 0 ? (
            <EmptyState title="امتیازی ثبت نشده" description="پس از ثبت اولین امتیاز، ترکیب هویت‌ها اینجا نمایش داده می‌شود" />
          ) : (
            <MetricBars data={identityData} unit="امتیاز" />
          )}
        </section>

        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>نقش کاربران</h2>
              <p>توزیع نقش‌ها در میان کاربران فعال</p>
            </div>
          </div>
          {roleData.length === 0 ? (
            <EmptyState title="کاربری ثبت نشده" description="پس از ثبت‌نام اولین کاربر، توزیع نقش‌ها اینجا نمایش داده می‌شود" />
          ) : (
            <DonutChart data={roleData} centerLabel="کاربر" />
          )}
        </section>
      </div>

      <section className="panel" style={{ marginTop: 20 }}>
        <div className="panel__head">
          <div>
            <h2>شاخص‌های مالی</h2>
            <p>درآمد، کمیسیون و تسویه</p>
          </div>
        </div>
        {money.instrumented ? (
          <p className="muted">شاخص‌های مالی از دفتر کل محاسبه می‌شوند</p>
        ) : (
          <EmptyState title="هنوز اندازه‌گیری نشده" description={money.reason ?? "دادهٔ مالی در این نسخه ثبت نمی‌شود"} />
        )}
      </section>

      <p className="muted" style={{ marginTop: 20, fontSize: "0.76rem" }}>
        بازه: {range.from} تا {range.to} · آخرین به‌روزرسانی:{" "}
        {new Date(asOf).toLocaleString("fa-IR", { calendar: "persian", dateStyle: "medium", timeStyle: "short" })}
      </p>
    </>
  );
}
