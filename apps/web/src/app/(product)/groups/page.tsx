import Link from "next/link";
import { WorldIcon } from "@/components/ui/world-icon";

export const metadata = { title: "گروه‌ها" };

/**
 * Groups — guest-accessible discovery of groups.
 * Sample groups are clearly labeled. Real groups + membership arrive later.
 * Social connection is opt-in and mutual-consent (non-negotiable #11).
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
    <div className="container section">
      <header className="app-hero glass glass--2 glass-edge">
        <span className="eyebrow">گروه و جامعه</span>
        <h1 className="app-hero__title">گروه‌ها</h1>
        <p className="lead">
          با آدم‌هایی که علاقه‌ی مشترک دارند پلن بساز. اتصال اجتماعی همیشه اختیاری و با رضایت
          دوطرفه است.
        </p>
      </header>

      <div className="sample-banner" role="note">
        <span className="badge badge--info">نمونه</span>
        <span className="subtle">این گروه‌ها نمایشی‌اند و عضو واقعی ندارند.</span>
      </div>

      <div className="groups-grid stagger">
        {SAMPLE_GROUPS.map((g, i) => {
          return (
            <div key={g.id} className="group-card card card--glass card--interactive" style={{ ["--i" as string]: i }}>
              <div className="group-card__head">
                <span className="avatar avatar--md" aria-hidden="true">
                  {g.name.slice(0, 1)}
                </span>
                <div>
                  <h3 className="group-card__name">{g.name}</h3>
                  <span className="badge badge--gold">
                    <WorldIcon world={g.world} size={13} /> {g.world}
                  </span>
                </div>
              </div>
              <p className="muted group-card__blurb">{g.blurb}</p>
              <div className="group-card__foot">
                <span className="subtle">
                  <span className="fa-num">{g.members}</span> عضو
                </span>
                <button type="button" className="btn btn--soft btn--sm" disabled title="در نسخه‌ی نمایشی غیرفعال است">
                  عضویت
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="card card--elevated text-center" style={{ marginBlockStart: "var(--space-6)" }}>
        <h2>گروه خودت را بساز</h2>
        <p className="prose">دوستان یا همکارانت را جمع کن و اولین پلن گروه را بساز.</p>
        <Link href="/plans/new" className="btn">
          ساخت پلن
        </Link>
      </div>
    </div>
  );
}
