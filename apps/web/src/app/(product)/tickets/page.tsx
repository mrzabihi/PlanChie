import Link from "next/link";
import { redirect } from "next/navigation";
import { listMyTickets } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loginHref } from "@/lib/config/redirect";
import { getBreadcrumbs } from "@/lib/breadcrumbs";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { IconArrowLeft } from "@/components/ui/icons";
import { StickerImage } from "@/components/sticker";
import { EMPTY_STATE_STICKERS, stickerPath } from "@/lib/sticker-assets";

export const metadata = { title: "بلیت‌های من" };
export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<string, string> = {
  issued: "صادرشده",
  checked_in: "واردشده",
  voided: "باطل",
  expired: "منقضی",
};

const dateFmt = new Intl.DateTimeFormat("fa-IR", {
  calendar: "persian",
  year: "numeric",
  month: "long",
  day: "numeric",
});

/**
 * My tickets — the participant's admission wallet.
 *
 * A ticket is private: this list shows only the caller's own tickets and never
 * carries a credential. The scannable QR lives on the single-ticket page
 * (`/tickets/[id]`), which is owner-only.
 */
export default async function TicketsPage() {
  const user = await getCurrentUser();
  if (!user) redirect(loginHref("/tickets"));

  const tickets = await listMyTickets(user.userId);
  const breadcrumbs = getBreadcrumbs("/tickets");

  return (
    <div className="container">
      <Breadcrumbs items={breadcrumbs} />

      <header className="page-head">
        <div className="page-head__text">
          <span className="eyebrow">ورود به تجربه</span>
          <h1 className="page-head__title">بلیت‌های من</h1>
          <p className="page-head__lead">
            بلیت ورودت به هر تجربه اینجاست. برای ورود، کد QR بلیت را در محل نشان بده.
          </p>
        </div>
      </header>

      {tickets.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state__sticker" aria-hidden="true">
            <StickerImage src={stickerPath(EMPTY_STATE_STICKERS.tickets) ?? ""} alt="" size={120} />
          </span>
          <p className="empty-state__title">هنوز بلیتی نداری</p>
          <p className="empty-state__text">
            وقتی در یک تجربه ثبت‌نام کنی و میزبان تأییدت کند، بلیت ورودت همین‌جا صادر می‌شود.
          </p>
          <Link href="/discover" className="btn">
            <span>کشف تجربه‌ها</span>
          </Link>
        </div>
      ) : (
        <div className="plan-rows">
          {tickets.map((t) => (
            <Link key={t.id} href={`/tickets/${t.id}`} className="plan-row">
              <span>
                <h2 className="plan-row__title">{t.planTitle}</h2>
                <span className="plan-row__meta">
                  <span className="fa-num">{dateFmt.format(new Date(t.issuedAt))}</span>
                  {t.checkedInAt ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>ورود ثبت شد</span>
                    </>
                  ) : null}
                </span>
              </span>
              <span className="plan-row__status" data-status={t.status}>
                {STATUS_LABEL[t.status] ?? t.status}
              </span>
              <span className="plan-row__arrow" aria-hidden="true">
                <IconArrowLeft size={18} />
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
