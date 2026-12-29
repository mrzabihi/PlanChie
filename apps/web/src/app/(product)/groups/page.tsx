import Link from "next/link";
import { listPublicGroups } from "@planchie/core";
import { IconPlus, IconUsers } from "@/components/ui/icons";
import { HeroImage } from "@/components/brand/hero-image";
import { getBreadcrumbs } from "@/lib/breadcrumbs";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";

export const metadata = { title: "گروه‌ها" };

/**
 * Groups — guest-accessible directory of PUBLIC groups.
 *
 * Directive §4: the page reads the SAME channel store the admin panel manages
 * (no hardcoded array, no fabricated member counts). Private/secret groups
 * never appear here (non-negotiable #7). Social connection is opt-in and
 * mutual-consent (non-negotiable #11).
 */
export default async function GroupsPage() {
  const groups = await listPublicGroups();

  return (
    <div className="container">
      <Breadcrumbs items={getBreadcrumbs("/groups")} />

      <header className="page-head page-head--with-art">
        <div className="page-head__text">
          <span className="eyebrow">گروه و جامعه</span>
          <h1 className="page-head__title">گروه‌ها</h1>
          <p className="page-head__lead">
            با آدم‌هایی که علاقه‌ی مشترک دارند پلن بساز. اتصال اجتماعی همیشه اختیاری و با رضایت
            دوطرفه است.
          </p>
        </div>
        <HeroImage
          concept="05-people-and-communities"
          alt="آدم‌ها و جمع‌های هم‌علاقه"
          priority
          maxWidth={380}
          sizes="(min-width: 900px) 380px, 92vw"
          className="page-head__art"
        />
      </header>

      {groups.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state__icon" aria-hidden="true">
            <IconUsers size={26} />
          </span>
          <p className="empty-state__title">هنوز گروهی ثبت نشده</p>
          <p className="empty-state__text">
            اولین گروه را بساز یا از پنل مدیریت گروه‌های نمونه را وارد کن.
          </p>
          <Link href="/groups/new" className="btn btn--soft">
            <IconPlus size={18} />
            <span>ساخت گروه</span>
          </Link>
        </div>
      ) : (
        <div className="group-rows">
          {groups.map((g) => (
            <Link
              key={g.id}
              href={`/groups/${encodeURIComponent(g.handle)}`}
              className="group-row"
            >
              <span className="group-row__art" aria-hidden="true">
                <IconUsers size={28} />
              </span>

              <div className="group-row__body">
                <h2 className="group-row__name">{g.name}</h2>
                {g.description && <p className="group-row__blurb">{g.description}</p>}
                <span className="group-row__meta">
                  <span className="group-row__world">@{g.handle}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {g.joinPolicy === "open"
                      ? "عضویت آزاد"
                      : g.joinPolicy === "approval"
                        ? "با تأیید"
                        : "دعوتی"}
                  </span>
                </span>
              </div>

              <span className="group-row__action">
                <span className="btn btn--soft btn--sm">مشاهده</span>
              </span>
            </Link>
          ))}
        </div>
      )}

      <section className="sec-head" style={{ marginBlockStart: "var(--space-8)" }}>
        <div>
          <h2 className="sec-head__title">گروه خودت را بساز</h2>
          <p className="sec-head__lead">
            دوستان یا همکارانت را جمع کن، یک نشان انتخاب کن و اولین پلن گروه را بساز.
          </p>
        </div>
        <Link href="/groups/new" className="btn">
          <IconPlus size={18} />
          <span>ساخت گروه</span>
        </Link>
      </section>
    </div>
  );
}
