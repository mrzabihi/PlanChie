import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTicketForOwner } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loginHref } from "@/lib/config/redirect";
import { getBreadcrumbs } from "@/lib/breadcrumbs";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { IconArrowLeft, IconTicket } from "@/components/ui/icons";
import { TicketQr } from "./ticket-qr";
import "./ticket.css";

export const metadata = { title: "بلیت ورود" };
export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<string, string> = {
  issued: "معتبر",
  checked_in: "واردشده",
  voided: "باطل",
  expired: "منقضی",
};

const dateTimeFmt = new Intl.DateTimeFormat("fa-IR", {
  calendar: "persian",
  dateStyle: "full",
  timeStyle: "short",
  timeZone: "Asia/Tehran",
});

/**
 * Admission ticket — the owner's private, scannable pass.
 *
 * This is the ONLY surface that renders a real QR. Access is owner-only: a
 * non-owner (or a guest) gets a 404, so ticket ids cannot be enumerated. The
 * credential is fetched server-side and handed to a client component that
 * paints the QR, keeping it out of the cached HTML body.
 */
export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(loginHref(`/tickets/${id}`));

  const ticket = await getTicketForOwner(id, user.userId);
  if (!ticket) notFound();

  const breadcrumbs = getBreadcrumbs(`/tickets/${id}`, { planTitle: ticket.planTitle });
  const statusLabel = STATUS_LABEL[ticket.status] ?? ticket.status;
  const isUsable = ticket.status === "issued";

  return (
    <div className="container container--narrow">
      <Breadcrumbs items={breadcrumbs} />

      <article className="tkt">
        <header className="tkt__head">
          <span className="eyebrow">بلیت ورود</span>
          <h1 className="tkt__title">{ticket.planTitle}</h1>
          <span className="tkt__status" data-status={ticket.status}>
            {statusLabel}
          </span>
        </header>

        <div className="tkt__qr-wrap">
          {isUsable ? (
            <TicketQr ticketId={ticket.id} />
          ) : (
            <div className="tkt__qr-disabled" role="note">
              <IconTicket size={40} />
              <p>
                {ticket.status === "checked_in"
                  ? "این بلیت قبلاً برای ورود استفاده شده است."
                  : ticket.status === "voided"
                    ? "این بلیت باطل شده است."
                    : "این بلیت منقضی شده است."}
              </p>
            </div>
          )}
        </div>

        <dl className="tkt__facts">
          <div>
            <dt className="subtle">صادرشده</dt>
            <dd className="fa-num">{dateTimeFmt.format(new Date(ticket.issuedAt))}</dd>
          </div>
          {ticket.expiresAt && (
            <div>
              <dt className="subtle">اعتبار تا</dt>
              <dd className="fa-num">{dateTimeFmt.format(new Date(ticket.expiresAt))}</dd>
            </div>
          )}
          {ticket.checkedInAt && (
            <div>
              <dt className="subtle">زمان ورود</dt>
              <dd className="fa-num">{dateTimeFmt.format(new Date(ticket.checkedInAt))}</dd>
            </div>
          )}
        </dl>

        <p className="tkt__note">
          این بلیت شخصی است؛ کد QR آن را با کسی به اشتراک نگذار. در محل، کد را به میزبان نشان بده
          تا اسکن شود.
        </p>

        <div className="tkt__actions">
          <Link href={`/plans/${ticket.planId}`} className="btn btn--ghost btn--block">
            <IconArrowLeft size={18} />
            <span>دیدن صفحهٔ پلن</span>
          </Link>
          <Link href="/tickets" className="btn btn--soft btn--block">
            همهٔ بلیت‌ها
          </Link>
        </div>
      </article>
    </div>
  );
}
