import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicGroupByHandle } from "@planchie/core";
import { IconArrowLeft, IconUsers } from "@/components/ui/icons";
import { getBreadcrumbs } from "@/lib/breadcrumbs";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";

export const metadata = { title: "گروه" };

/**
 * Public group detail — `/groups/[handle]`.
 *
 * Reads the same channel store as the directory. A private/secret group (or an
 * unknown handle) returns 404 rather than confirming existence (non-negotiable
 * #7). No member count is shown because no real membership table exists yet —
 * we never fabricate one.
 */
export default async function GroupDetailPage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
  const group = await getPublicGroupByHandle(decodeURIComponent(handle));
  if (!group) notFound();

  const joinLabel =
    group.joinPolicy === "open"
      ? "عضویت آزاد"
      : group.joinPolicy === "approval"
        ? "با تأیید مدیر"
        : "فقط با دعوت";

  return (
    <div className="container">
      <Breadcrumbs items={getBreadcrumbs(`/groups/${group.handle}`, { groupName: group.name })} />

      <header className="page-head">
        <div className="page-head__text">
          <span className="eyebrow">گروه</span>
          <h1 className="page-head__title">{group.name}</h1>
          <p className="page-head__lead">@{group.handle}</p>
        </div>
      </header>

      <section className="group-detail">
        <div className="group-detail__art" aria-hidden="true">
          <IconUsers size={40} />
        </div>
        <div className="group-detail__body">
          {group.description ? (
            <p className="group-detail__desc">{group.description}</p>
          ) : (
            <p className="group-detail__desc muted">این گروه هنوز توضیحی ندارد.</p>
          )}
          <span className="group-detail__meta">
            <span>{joinLabel}</span>
          </span>
        </div>
      </section>

      <div className="group-detail__actions">
        <Link href="/groups" className="btn btn--soft">
          <IconArrowLeft size={16} />
          <span>بازگشت به گروه‌ها</span>
        </Link>
      </div>
    </div>
  );
}
