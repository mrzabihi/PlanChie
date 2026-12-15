import { requirePermission } from "@/lib/admin/guard";
import { bridgeGet } from "@/lib/admin/bridge";
import { PageHeader } from "@/components/ui/page-header";
import { KpiCard } from "@/components/ui/kpi-card";
import { TrendChart } from "@/components/ui/trend-chart";
import { DeltaBadge } from "@/components/ui/delta-badge";
import { BarChart } from "@/components/ui/bar-chart";
import { EmptyState, Notice } from "@/components/ui/states";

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

const RANGES = [
  { days: 7, label: "۷ روز" },
  { days: 30, label: "۳۰ روز" },
  { days: 90, label: "۹۰ روز" },
];

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  await requirePermission("admin.report.read");

  const params = await searchParams;
  const requested = Number(params.days ?? "30");
  const days = [7, 30, 90].includes(requested) ? requested : 30;

  const result = await bridgeGet<BiSnapshot>(`/api/internal/admin/bi?days=${days}`);

  if (!result.ok) {
    return (
      <>
        <PageHeader title="تحلیل و روند" description="روند رشد پلتفرم از دادهٔ واقعی" />
        <Notice tone="warn">{result.message_fa}</Notice>
      </>
    );
  }

  const { series, totals, deltas, northStar, pipeline, money, range, asOf } = result.data;
  const hasAnyData =
    totals.users > 0 || totals.plans > 0 || totals.checkIns > 0 || totals.stamps > 0 || totals.ratings > 0;

  return (
    <>
      <PageHeader
        title="تحلیل و روند"
        description="روند روزانه، تغییر نسبت به دورهٔ قبل، و ستارهٔ شمالی؛ هر عدد از دادهٔ واقعی محاسبه می‌شود"
        actions={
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
        }
      />

      {/* North Star — the single metric the product is steered by. */}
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
          ورود کاربر یا ثبت حضور، این نمودارها خودکار پر می‌شوند.
        </Notice>
      )}

      <div className="kpi-grid kpi-grid--five" style={{ marginTop: 20 }}>
        <KpiCard
          label="کاربران جدید"
          value={totals.users}
          foot={`دورهٔ قبل: ${deltas.users.previous.toLocaleString("fa-IR")}`}
        />
        <KpiCard
          label="پلن‌های جدید"
          value={totals.plans}
          foot={`دورهٔ قبل: ${deltas.plans.previous.toLocaleString("fa-IR")}`}
        />
        <KpiCard
          label="حضورهای تأییدشده"
          value={totals.checkIns}
          foot={`دورهٔ قبل: ${deltas.checkIns.previous.toLocaleString("fa-IR")}`}
        />
        <KpiCard
          label="مهرهای گذرنامه"
          value={totals.stamps}
          foot={`دورهٔ قبل: ${deltas.stamps.previous.toLocaleString("fa-IR")}`}
        />
        <KpiCard
          label="امتیازهای ثبت‌شده"
          value={totals.ratings}
          foot={`دورهٔ قبل: ${deltas.ratings.previous.toLocaleString("fa-IR")}`}
        />
      </div>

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
          <TrendChart
            label="کاربران جدید در روز"
            unit="کاربر"
            points={series.map((p) => ({ date: p.date, value: p.users }))}
          />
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
          <TrendChart
            label="پلن‌های جدید در روز"
            unit="پلن"
            points={series.map((p) => ({ date: p.date, value: p.plans }))}
          />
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
          <TrendChart
            label="حضورهای تأییدشده در روز"
            unit="حضور"
            points={series.map((p) => ({ date: p.date, value: p.checkIns }))}
          />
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
          <TrendChart
            label="مهرهای گذرنامه در روز"
            unit="مهر"
            points={series.map((p) => ({ date: p.date, value: p.stamps }))}
          />
        </section>
      </div>

      <div className="grid-2" style={{ marginTop: 20 }}>
        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>قیف وضعیت پلن‌ها</h2>
              <p>عکس لحظه‌ای از وضعیت فعلی پلن‌ها (نه قیف هم‌گروهی تاریخی)</p>
            </div>
          </div>
          {pipeline.every((s) => s.count === 0) ? (
            <EmptyState title="پلنی ثبت نشده" description="پس از ساخت اولین پلن، توزیع وضعیت اینجا نمایش داده می‌شود" />
          ) : (
            <BarChart data={pipeline.map((s) => ({ label: s.label, value: s.count }))} />
          )}
        </section>

        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>شاخص‌های مالی</h2>
              <p>درآمد، کمیسیون و تسویه</p>
            </div>
          </div>
          {money.instrumented ? (
            <p className="muted">شاخص‌های مالی از دفتر کل محاسبه می‌شوند</p>
          ) : (
            <EmptyState
              title="هنوز اندازه‌گیری نشده"
              description={money.reason ?? "دادهٔ مالی در این نسخه ثبت نمی‌شود"}
            />
          )}
        </section>
      </div>

      <p className="muted" style={{ marginTop: 20, fontSize: "0.76rem" }}>
        بازه: {range.from} تا {range.to} · آخرین به‌روزرسانی:{" "}
        {new Date(asOf).toLocaleString("fa-IR", { calendar: "persian", dateStyle: "medium", timeStyle: "short" })}
      </p>
    </>
  );
}
