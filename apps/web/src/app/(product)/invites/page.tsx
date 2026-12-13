import Link from "next/link";
import { redirect } from "next/navigation";
import { listMyInvites } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loginHref } from "@/lib/config/redirect";
import { getBreadcrumbs } from "@/lib/breadcrumbs";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { StickerImage } from "@/components/sticker";
import { EMPTY_STATE_STICKERS, stickerPath } from "@/lib/sticker-assets";

export const metadata = { title: "دعوت‌نامه‌ها" };
export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<string, string> = {
  active: "فعال",
  expired: "منقضی",
  revoked: "لغو‌شده",
  exhausted: "تمام‌شده",
};

const dateFmt = new Intl.DateTimeFormat("fa-IR", {
  calendar: "persian",
  dateStyle: "medium",
  timeZone: "Asia/Tehran",
});

/**
 * My invites — the real list of invite links this user created.
 *
 * Data comes from `listMyInvites` (active invites only, owner-scoped). Each row
 * links to the public invite page. No fabricated rows: an empty list renders a
 * real empty state with a path to create a plan.
 */
export default async function InvitesPage() {
  const user = await getCurrentUser();
  if (!user) redirect(loginHref("/invites"));

  const invites = await listMyInvites(user.userId);
  const breadcrumbs = getBreadcrumbs("/invites");

  return (
    <div className="container container--narrow">
      <Breadcrumbs items={breadcrumbs} />
      <header className="page-head">
        <div className="page-head__text">
          <h1 className="page-head__title">دعوت‌نامه‌ها</h1>
          <p className="page-head__lead">لینک‌های دعوتی که ساخته‌ای و وضعیت هرکدام</p>
        </div>
      </header>

      {invites.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state__sticker" aria-hidden="true">
            <StickerImage src={stickerPath(EMPTY_STATE_STICKERS.invites) ?? ""} alt="" size={120} />
          </span>
          <h2 className="empty-state__title">هنوز دعوت‌نامه‌ای نساخته‌ای</h2>
          <p className="empty-state__text">
            وقتی پلنی بسازی می‌توانی لینک دعوت بسازی و دوستانت را خبر کنی
          </p>
          <Link href="/plans/new" className="btn btn--sm">
            ساخت پلن
          </Link>
        </div>
      ) : (
        <div className="plan-rows">
          {invites.map((inv) => {
            const remaining =
              inv.maxUses === null ? null : Math.max(0, inv.maxUses - inv.usesCount);
            return (
              <Link key={inv.id} href={`/invite/${inv.id}`} className="plan-row">
                <div>
                  <h2 className="plan-row__title">{inv.title}</h2>
                  <div className="plan-row__meta">
                    <span>
                      {inv.usesCount.toLocaleString("fa-IR")}
                      {inv.maxUses !== null && ` از ${inv.maxUses.toLocaleString("fa-IR")}`} استفاده
                    </span>
                    {remaining !== null && (
                      <span>{remaining.toLocaleString("fa-IR")} باقی‌مانده</span>
                    )}
                    {inv.expiresAt !== null && (
                      <span>تا {dateFmt.format(new Date(inv.expiresAt))}</span>
                    )}
                  </div>
                </div>
                <span className="plan-row__status" data-status={inv.status}>
                  {STATUS_LABEL[inv.status] ?? inv.status}
                </span>
                <span className="plan-row__arrow" aria-hidden="true">
                  ←
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
