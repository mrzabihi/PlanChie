import Link from "next/link";
import { redirect } from "next/navigation";
import { getHostDashboard } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { IconPlus } from "@/components/ui/icons";

export const metadata = { title: "مدیریت پلن‌ها" };

const STATUS_LABEL: Record<string, string> = {
  draft: "پیش‌نویس",
  pending_review: "در بازبینی",
  published: "منتشرشده",
  full: "تکمیل ظرفیت",
  in_progress: "در حال برگزاری",
  completed: "برگزارشده",
  cancelled: "لغوشده",
};

/**
 * HOST-001..003 (R2 base): the host's own dashboard — status counts and the
 * plan ledger. Reports are curator/admin-only (permission matrix §2.5) and
 * arrive with R6 moderation tooling; nothing is faked here.
 */
export default async function ManagePlansPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth?next=/plans/manage");

  const dashboard = await getHostDashboard(user.userId);

  const stats = [
    { label: "پیش‌نویس", value: dashboard.counts.draft },
    { label: "در بازبینی", value: dashboard.counts.pendingReview },
    { label: "منتشرشده", value: dashboard.counts.published },
    { label: "لغوشده", value: dashboard.counts.cancelled },
  ];

  return (
    <div className="container">
      <header className="page-head">
        <div className="page-head__text">
          <h1 className="page-head__title">مدیریت پلن‌ها</h1>
          <p className="page-head__lead">
            وضعیت همه‌ی پلن‌هایی که ساخته‌ای — از پیش‌نویس تا انتشار.
          </p>
        </div>
        <div className="page-head__actions">
          <Link href="/plans/new" className="btn">
            <IconPlus size={18} />
            <span>پلن جدید</span>
          </Link>
        </div>
      </header>

      <dl className="manage-stats" aria-label="آمار پلن‌ها">
        {stats.map((s) => (
          <div key={s.label} className="manage-stats__item">
            <dt className="subtle">{s.label}</dt>
            <dd className="manage-stats__value fa-num">{s.value}</dd>
          </div>
        ))}
      </dl>

      {dashboard.plans.length === 0 ? (
        <div className="empty-state">
          <h2 className="empty-state__title">هنوز پلنی نساخته‌ای</h2>
          <p className="empty-state__text">
            از یک ایده‌ی ساده شروع کن؛ ساخت پیش‌نویس کمتر از یک دقیقه طول می‌کشد.
          </p>
          <Link href="/plans/new" className="btn">
            <IconPlus size={18} />
            <span>ساخت اولین پلن</span>
          </Link>
        </div>
      ) : (
        <div className="manage-rows">
          {dashboard.plans.map((p) => (
            <Link key={p.id} href={`/plans/${p.id}`} className="manage-rows__row">
              <span className="manage-rows__title">{p.title}</span>
              <span className="manage-rows__sub subtle">
                {p.visibility === "public" ? "عمومی" : "خصوصی"} ·{" "}
                {p.priceModel === "free" ? "رایگان" : "پولی"}
                {p.capacity ? ` · ظرفیت ${p.capacity} نفر` : ""}
              </span>
              <span
                className={`badge${
                  p.status === "published"
                    ? " badge--safe"
                    : p.status === "cancelled"
                      ? " badge--danger"
                      : " badge--info"
                }`}
              >
                {STATUS_LABEL[p.status] ?? p.status}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
