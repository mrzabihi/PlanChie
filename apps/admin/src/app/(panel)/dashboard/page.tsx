import { bridgeGet } from "@/lib/admin/bridge";
import { PageHeader } from "@/components/ui/page-header";
import { KpiCard } from "@/components/ui/kpi-card";
import { Badge, planStatusBadge } from "@/components/ui/badge";
import { ExportMenu } from "@/components/ui/export-menu";
import { EmptyState, Notice } from "@/components/ui/states";
import { DonutChart, SkylineChart, MetricBars } from "@/components/ui/charts";

export const metadata = { title: "داشبورد اجرایی" };
export const dynamic = "force-dynamic";

interface OverviewSnapshot {
  asOf: string;
  devMode: boolean;
  kpis: {
    usersTotal: number;
    usersActive: number;
    usersSuspended: number;
    usersDeleted: number;
    users: number;
    staffUsers: number;
    plans: number;
    publishedPlans: number;
    pendingReviewPlans: number;
    draftPlans: number;
    groups: number;
    activeInvites: number;
    activeGrants: number;
    passportStamps: number;
    ratings: number;
  };
  planStatus: Array<{ key: string; count: number }>;
  planWorlds: Array<{ key: string; count: number }>;
  ratingsByIdentity: Array<{ key: string; count: number }>;
  userRoles: Array<{ key: string; count: number }>;
  recentPlans: Array<{ id: string; title: string; status: string; createdAt: number }>;
}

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

export default async function DashboardPage() {
  const result = await bridgeGet<OverviewSnapshot>("/api/internal/admin/overview");

  if (!result.ok) {
    return (
      <>
        <PageHeader title="داشبورد اجرایی" description="نمای کلی سلامت پلتفرم از دادهٔ واقعی" />
        <Notice tone="warn">{result.message_fa}</Notice>
      </>
    );
  }

  const { kpis, planStatus, planWorlds, ratingsByIdentity, userRoles, recentPlans, asOf, devMode } =
    result.data;

  const hasAnyData = kpis.users > 0 || kpis.plans > 0 || kpis.groups > 0;
  // When the DB-backed readmodel is not wired (devMode false) the snapshot is
  // all zeros because no data was RECEIVED — not because the real value is 0.
  // Pass null so the cards render «داده‌ای ثبت نشده» instead of a misleading ۰.
  const metric = (n: number): number | null => (devMode ? n : null);

  return (
    <>
      <PageHeader
        title="داشبورد اجرایی"
        description="نمای کلی سلامت پلتفرم؛ هر عدد از دادهٔ واقعی محاسبه می‌شود و جای خالی یعنی «ثبت نشده»، نه صفر ساختگی"
        actions={<ExportMenu resource="plans" />}
      />

      <div className="kpi-grid">
        <KpiCard
          label="کاربران"
          value={metric(kpis.usersTotal)}
          foot={`${kpis.usersActive.toLocaleString("fa-IR")} فعال؛ ${kpis.usersSuspended.toLocaleString("fa-IR")} تعلیق‌شده`}
          definition="کل حساب‌های ثبت‌شده در همهٔ وضعیت‌ها؛ برابر با جمع جدول کاربران"
          href="/users"
        />
        <KpiCard
          label="پلن‌ها"
          value={metric(kpis.plans)}
          foot={`${kpis.publishedPlans.toLocaleString("fa-IR")} منتشرشده`}
          definition="همهٔ پلن‌های حذف‌نشده در همهٔ وضعیت‌ها؛ برابر با جمع جدول پلن‌ها"
          href="/plans"
        />
        <KpiCard
          label="در انتظار بازبینی"
          value={metric(kpis.pendingReviewPlans)}
          foot="نیازمند اقدام تحریریه"
          definition="پلن‌های وضعیت «در انتظار بازبینی»؛ کلیک فیلتر همان وضعیت را اعمال می‌کند"
          href="/plans?status=pending_review"
        />
        <KpiCard
          label="گروه‌ها"
          value={metric(kpis.groups)}
          definition="گروه‌های حذف‌نشده"
          href="/groups"
        />
        <KpiCard
          label="دعوت‌نامه‌های فعال"
          value={metric(kpis.activeInvites)}
          foot={`${kpis.activeGrants.toLocaleString("fa-IR")} دسترسی فعال`}
          definition="دعوت‌نامه‌های فعال و منقضی‌نشده"
          href="/invitations"
        />
        <KpiCard
          label="مهرهای گذرنامه"
          value={metric(kpis.passportStamps)}
          definition="مهرهای صادرشدهٔ واقعی به‌علاوهٔ دفتر نمونه"
          href="/passports"
        />
        <KpiCard
          label="امتیازهای ثبت‌شده"
          value={metric(kpis.ratings)}
          foot="سه هویت مستقل"
          definition="امتیازهای ثبت‌شده در سه هویت مستقل؛ هرگز با هم جمع نمی‌شوند"
          href="/reputation"
        />
      </div>

      {!hasAnyData && (
        <Notice>
          هنوز دادهٔ عملیاتی ثبت نشده است. با ساخت پلن، گروه یا دعوت‌نامه در پلتفرم، این داشبورد
          به‌صورت خودکار پر می‌شود
        </Notice>
      )}

      <div className="grid-2" style={{ marginTop: 20 }}>
        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>وضعیت پلن‌ها</h2>
              <p>توزیع پلن‌ها بر اساس وضعیت</p>
            </div>
          </div>
          {planStatus.length === 0 ? (
            <EmptyState title="پلنی ثبت نشده" description="پس از ساخت اولین پلن، توزیع وضعیت اینجا نمایش داده می‌شود" />
          ) : (
            <DonutChart
              data={planStatus.map((s) => ({ label: planStatusBadge(s.key).label, value: s.count }))}
              centerLabel="پلن"
            />
          )}
        </section>

        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>دنیاهای پلن</h2>
              <p>توزیع پلن‌ها بر اساس دستهٔ موضوعی</p>
            </div>
          </div>
          {planWorlds.length === 0 ? (
            <EmptyState title="دسته‌بندی‌ای ثبت نشده" description="با ثبت پلن دارای دنیا، این نمودار پر می‌شود" />
          ) : (
            <SkylineChart data={planWorlds.map((w) => ({ label: w.key, value: w.count }))} unit="پلن" />
          )}
        </section>
      </div>

      <div className="grid-2" style={{ marginTop: 20 }}>
        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>نقش کاربران</h2>
              <p>توزیع حساب‌ها بر اساس نقش</p>
            </div>
          </div>
          {userRoles.length === 0 ? (
            <EmptyState title="کاربری ثبت نشده" description="با ورود اولین کاربر، این بخش پر می‌شود" />
          ) : (
            <MetricBars data={userRoles.map((r) => ({ label: ROLE_LABELS[r.key] ?? r.key, value: r.count }))} unit="نفر" />
          )}
        </section>

        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>امتیازها بر اساس هویت</h2>
              <p>سه هویت مستقل؛ هرگز با هم جمع نمی‌شوند</p>
            </div>
          </div>
          {ratingsByIdentity.length === 0 ? (
            <EmptyState title="امتیازی ثبت نشده" description="امتیازها فقط پس از حضور تأییدشدهٔ سرور ثبت می‌شوند" />
          ) : (
            <MetricBars
              data={ratingsByIdentity.map((r) => ({ label: IDENTITY_LABELS[r.key] ?? r.key, value: r.count }))}
              unit="امتیاز"
            />
          )}
        </section>
      </div>

      <section className="panel" style={{ marginTop: 20 }}>
        <div className="panel__head">
          <div>
            <h2>آخرین پلن‌ها</h2>
            <p>تازه‌ترین پلن‌های ساخته‌شده</p>
          </div>
        </div>
        {recentPlans.length === 0 ? (
          <EmptyState title="پلنی ثبت نشده" description="پس از ساخت اولین پلن، اینجا فهرست می‌شود" />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>عنوان</th>
                  <th>وضعیت</th>
                  <th>تاریخ ساخت</th>
                </tr>
              </thead>
              <tbody>
                {recentPlans.map((p) => {
                  const badge = planStatusBadge(p.status);
                  return (
                    <tr key={p.id}>
                      <td>{p.title}</td>
                      <td>
                        <Badge tone={badge.tone}>{badge.label}</Badge>
                      </td>
                      <td className="num">
                        {new Date(p.createdAt).toLocaleDateString("fa-IR", {
                          calendar: "persian",
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                        })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="muted" style={{ marginTop: 20, fontSize: "0.76rem" }}>
        آخرین به‌روزرسانی:{" "}
        {new Date(asOf).toLocaleString("fa-IR", { calendar: "persian", dateStyle: "medium", timeStyle: "short" })}
      </p>
    </>
  );
}
