import { redirect } from "next/navigation";
import { countMyUnread, listMyNotifications } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loginHref } from "@/lib/config/redirect";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { getBreadcrumbs } from "@/lib/breadcrumbs";
import { NotificationsClient } from "./notifications-client";

export const metadata = { title: "اعلان‌ها" };
export const dynamic = "force-dynamic";

/**
 * The notification center — the caller's real notifications, newest first.
 * Owner-scoped server read; the client handles mark-read without a full reload.
 */
export default async function NotificationsPage() {
  const user = await getCurrentUser();
  if (!user) redirect(loginHref("/notifications"));

  const [notifications, unread] = await Promise.all([
    listMyNotifications(user.userId),
    countMyUnread(user.userId),
  ]);

  const breadcrumbs = getBreadcrumbs("/notifications");

  return (
    <div className="container container--narrow">
      <Breadcrumbs items={breadcrumbs} />

      <header className="page-head">
        <div className="page-head__text">
          <h1 className="page-head__title">اعلان‌ها</h1>
          <p className="page-head__lead">
            یادآوری قرارها، نتیجهٔ درخواست‌ها و خبرهای مهم، همه یک‌جا
          </p>
        </div>
      </header>

      <NotificationsClient initial={notifications} initialUnread={unread} />
    </div>
  );
}
