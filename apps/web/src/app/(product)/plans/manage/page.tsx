import Link from "next/link";
import { redirect } from "next/navigation";
import { getHostDashboard } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { stickerPath } from "@/lib/sticker-assets";
import { IconPlus } from "@/components/ui/icons";
import { ManageClient, type ManagePlan } from "./manage-client";

export const metadata = { title: "مدیریت پلن‌ها" };
export const dynamic = "force-dynamic";

/**
 * HOST-001..003 (R2 base): the host's own dashboard — status counts and the
 * plan ledger. Reports are curator/admin-only (permission matrix §2.5) and
 * arrive with R6 moderation tooling; nothing is faked here.
 *
 * The interactive layer (status tabs, search, sticker covers) is a client
 * component; the data is fetched server-side so the private list never leaves
 * a shared cache.
 */
export default async function ManagePlansPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth?next=/plans/manage");

  const dashboard = await getHostDashboard(user.userId);

  const plans: ManagePlan[] = dashboard.plans.map((p) => ({
    id: p.id,
    title: p.title,
    status: p.status,
    visibility: p.visibility,
    priceModel: p.priceModel,
    capacity: p.capacity,
    seatsTaken: p.seatsTaken,
    startsAt: p.startsAt ? p.startsAt.toISOString() : null,
    publishedAt: p.publishedAt ? p.publishedAt.toISOString() : null,
    // Resolve the sticker path on the server so the card image is in the first
    // HTML paint (no client fetch, no monogram flash). Null → monogram.
    stickerSrc:
      p.artChoice?.kind === "sticker" && typeof p.artChoice.id === "number"
        ? stickerPath(p.artChoice.id)
        : null,
  }));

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

      <ManageClient plans={plans} />
    </div>
  );
}
