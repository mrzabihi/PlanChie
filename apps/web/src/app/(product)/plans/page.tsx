import Link from "next/link";
import { redirect } from "next/navigation";
import { listMyPlans } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loginHref } from "@/lib/config/redirect";
import { getBreadcrumbs } from "@/lib/breadcrumbs";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { IconArrowLeft, IconPlus } from "@/components/ui/icons";
import { StickerImage } from "@/components/sticker";
import { EMPTY_STATE_STICKERS, stickerPath } from "@/lib/sticker-assets";

export const metadata = { title: "پلن‌های من" };

const STATUS_LABEL: Record<string, string> = {
  draft: "پیش‌نویس",
  pending_review: "در انتظار بازبینی",
  published: "منتشرشده",
  rejected: "ردشده",
  full: "پر",
  in_progress: "در حال اجرا",
  completed: "تمام‌شده",
  cancelled: "لغوشده",
  archived: "بایگانی",
};

const PRICE_LABEL: Record<string, string> = {
  free: "رایگان",
  paid: "پرداختی",
};

const VISIBILITY_LABEL: Record<string, string> = {
  public: "عمومی",
  private: "خصوصی",
  invite_only: "فقط دعوتی",
};

const dateFmt = new Intl.DateTimeFormat("fa-IR", {
  year: "numeric",
  month: "long",
  day: "numeric",
});

/**
 * My plans — the host's own workspace.
 *
 * Editorial hairline rows, not a card grid: each plan is one line of the
 * owner's ledger. Status is carried by a small dot + label, never a loud badge.
 */
export default async function MyPlansPage() {
  const user = await getCurrentUser();
  if (!user) redirect(loginHref("/plans"));

  const plans = await listMyPlans(user.userId);
  const breadcrumbs = getBreadcrumbs("/plans");

  return (
    <div className="container">
      <Breadcrumbs items={breadcrumbs} />

      <header className="page-head">
        <div className="page-head__text">
          <span className="eyebrow">میزبانی</span>
          <h1 className="page-head__title">پلن‌های من</h1>
          <p className="page-head__lead">
            هر پلنی که ساخته‌ای اینجاست — از پیش‌نویس تا منتشرشده. یکی را باز کن و ادامه بده.
          </p>
        </div>
        <div className="page-head__actions">
          <Link href="/plans/manage" className="btn btn--ghost">
            <span>مدیریت</span>
          </Link>
          <Link href="/plans/new" className="btn">
            <IconPlus size={18} />
            <span>پلن جدید</span>
          </Link>
        </div>
      </header>

      {plans.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state__sticker" aria-hidden="true">
            <StickerImage src={stickerPath(EMPTY_STATE_STICKERS.plans) ?? ""} alt="" size={120} />
          </span>
          <p className="empty-state__title">هنوز پلنی نساخته‌ای</p>
          <p className="empty-state__text">
            از یک ایده‌ی کوچک شروع کن؛ بقیه‌اش را با هم می‌سازیم.
          </p>
          <Link href="/plans/new" className="btn">
            <IconPlus size={18} />
            <span>اولین پلنت را بساز</span>
          </Link>
        </div>
      ) : (
        <div className="plan-rows">
          {plans.map((p) => {
            const isDraft = p.status === "draft";
            return (
              <Link
                key={p.id}
                href={isDraft ? `/plans/new?draft=${p.id}` : `/plans/${p.id}`}
                className="plan-row"
              >
                <span>
                  <h2 className="plan-row__title">{p.title}</h2>
                  <span className="plan-row__meta">
                    <span>{PRICE_LABEL[p.priceModel] ?? p.priceModel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{VISIBILITY_LABEL[p.visibility] ?? p.visibility}</span>
                    <span aria-hidden="true">·</span>
                    <span className="fa-num">{dateFmt.format(p.createdAt)}</span>
                  </span>
                </span>
                <span className="plan-row__status" data-status={p.status}>
                  {STATUS_LABEL[p.status] ?? p.status}
                </span>
                {isDraft ? (
                  <span className="plan-row__arrow">ادامه</span>
                ) : (
                  <span className="plan-row__arrow" aria-hidden="true">
                    <IconArrowLeft size={18} />
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
