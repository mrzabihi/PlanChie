import { redirect } from "next/navigation";
import { getMyRelationsOverview } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loginHref } from "@/lib/config/redirect";
import { getBreadcrumbs } from "@/lib/breadcrumbs";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { RelationsClient } from "./relations-client";
import { artChoiceSrc } from "@/lib/plan-art";

export const metadata = { title: "دوستان" };
export const dynamic = "force-dynamic";

/**
 * PR11 — «روابط من»: friends, requests, owned groups, saved plans, and
 * suggestions in one place, role-separated. Owner-scoped server read; the
 * client handles accept/decline/remove/save without a full reload and keeps
 * the scroll offset per list.
 */
export default async function FriendsPage() {
  const user = await getCurrentUser();
  if (!user) redirect(loginHref("/friends"));

  const overview = await getMyRelationsOverview(user.userId);
  const breadcrumbs = getBreadcrumbs("/friends");
  // RG02 — resolve each owned group's emblem sticker to a public URL on the
  // server so the group row shows the emblem the owner picked.
  const groupArt: Record<string, string | null> = Object.fromEntries(
    overview.ownedGroups.map((g) => [g.id, artChoiceSrc(g.artChoice)]),
  );

  return (
    <div className="container container--narrow">
      <Breadcrumbs items={breadcrumbs} />

      <header className="page-head">
        <div className="page-head__text">
          <h1 className="page-head__title">روابط من</h1>
          <p className="page-head__lead">
            دوستان، درخواست‌ها، گروه‌های تحت مدیریت و پلن‌های ذخیره‌شده، همه یک‌جا و تفکیک‌شده
          </p>
        </div>
      </header>

      <RelationsClient initial={overview} groupArt={groupArt} />
    </div>
  );
}
