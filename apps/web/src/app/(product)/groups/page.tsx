import Link from "next/link";
import Image from "next/image";
import { worldById } from "@/lib/worlds";
import { WorldIcon } from "@/components/ui/world-icon";
import { IconPlus } from "@/components/ui/icons";
import { HeroImage } from "@/components/brand/hero-image";
import { getBreadcrumbs } from "@/lib/breadcrumbs";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";

export const metadata = { title: "گروه‌ها" };

/**
 * Groups — guest-accessible discovery of groups.
 * Sample groups are clearly labeled. Real groups + membership arrive later.
 * Social connection is opt-in and mutual-consent (non-negotiable #11).
 * Hero scene 05 (people & communities) matches the page's subject.
 */
const SAMPLE_GROUPS = [
  { id: "g1", name: "صبح‌های آرام", world: "آرامش", members: 24, blurb: "کافه، کتاب و سکوت صبحگاهی." },
  { id: "g2", name: "شب‌گردهای تهران", world: "شبانه", members: 41, blurb: "شهر بعد از تاریکی." },
  { id: "g3", name: "دست‌سازها", world: "خلاقیت", members: 18, blurb: "سفال، چوب و ساختن با دست." },
  { id: "g4", name: "کوه و مسیر", world: "ماجراجویی", members: 33, blurb: "صعودهای سبک آخر هفته." },
  { id: "g5", name: "طبیعت‌گردها", world: "طبیعت", members: 27, blurb: "پیاده‌روی و هوای آزاد." },
  { id: "g6", name: "شب شعر", world: "فرهنگ", members: 15, blurb: "خواندن و شنیدن." },
];

export default function GroupsPage() {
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

      <p className="sample-note2" role="note">
        این گروه‌ها نمایشی‌اند و عضو واقعی ندارند.
      </p>

      <div className="group-rows">
        {SAMPLE_GROUPS.map((g) => {
          const world = worldById(g.world);
          return (
            <div key={g.id} className="group-row">
              <span className="group-row__art">
                {world && (
                  <Image
                    src={world.art}
                    alt=""
                    width={1024}
                    height={768}
                    sizes="96px"
                  />
                )}
              </span>

              <div className="group-row__body">
                <h2 className="group-row__name">{g.name}</h2>
                <p className="group-row__blurb">{g.blurb}</p>
                <span className="group-row__meta">
                  <span className="group-row__world">
                    <WorldIcon world={g.world} size={13} />
                    {g.world}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    <span className="fa-num">{g.members}</span> عضو
                  </span>
                </span>
              </div>

              <div className="group-row__action">
                <button
                  type="button"
                  className="btn btn--soft btn--sm"
                  disabled
                  title="در نسخه‌ی نمایشی غیرفعال است"
                >
                  عضویت
                </button>
              </div>
            </div>
          );
        })}
      </div>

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
