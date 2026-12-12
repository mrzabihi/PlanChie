import Link from "next/link";
import { listPublicLeagues, seedLeagueDemo, type LeagueStage } from "@planchie/core";

export const metadata = {
  title: "لیگ‌های چالشی — مجلهٔ پلن‌چیه؟",
  description: "لیگ‌های فصلی پلن‌چیه؟: مأموریت، داوری، دفتر امتیاز و رتبه‌بندی تجربه‌های واقعی در شهر.",
};

const STAGE_FA: Record<LeagueStage, string> = {
  draft: "پیش‌نویس",
  registration: "ثبت‌نام",
  active: "فعال",
  submission_closed: "بسته‌شدن ارسال",
  judging: "داوری",
  appeal: "مهلت اعتراض",
  final: "نتیجه نهایی",
  archived: "آرشیو",
};

function faDate(iso: string | null): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("fa-IR", { dateStyle: "long", timeZone: "Asia/Tehran" }).format(
    new Date(iso),
  );
}

export default async function LeaguesPage() {
  seedLeagueDemo();
  const leagues = await listPublicLeagues();
  const isDev = process.env.NODE_ENV !== "production";

  return (
    <div className="mgz">
      <header className="mgz-band" aria-labelledby="leagues-title">
        <div className="container">
          <p className="mgz-eyebrow">چالش‌های فصلی</p>
          <h1 id="leagues-title" className="mgz-title">
            لیگ‌های چالشی
          </h1>
          <p className="mgz-lead">
            در یک لیگ شرکت کن، مأموریت‌ها را انجام بده و امتیاز بگیر. رتبه از دفتر امتیاز می‌آید، نه از
            هیچ مدیر و داوری.
          </p>
          {isDev ? (
            <p className="mgz-devnote">این محتوا نمونهٔ توسعه است و دادهٔ واقعی محسوب نمی‌شود.</p>
          ) : null}
        </div>
      </header>

      <nav className="container mgz-tabs" aria-label="بخش‌های مجله">
        <Link href="/magazine" className="mgz-tab">
          مطلب‌ها
        </Link>
        <Link href="/magazine/videos" className="mgz-tab">
          ویدئوها
        </Link>
        <Link href="/magazine/memories" className="mgz-tab">
          خاطره‌ها
        </Link>
        <Link href="/magazine/leagues" className="mgz-tab mgz-tab--active" aria-current="page">
          لیگ‌ها
        </Link>
      </nav>

      <div className="container">
        {leagues.length === 0 ? (
          <p className="mgz-empty">هنوز لیگ فعالی آغاز نشده است.</p>
        ) : (
          <div className="mgz-leagues">
            {leagues.map((l) => (
              <Link key={l.id} href={`/magazine/leagues/${l.slug}`} className="mgz-league-card">
                <div className="mgz-league-card__top">
                  <span className="mgz-chip mgz-chip--strong">{STAGE_FA[l.stage]}</span>
                  <span className="mgz-chip mgz-chip--plain">{l.memberCount} عضو</span>
                </div>
                <h2 className="mgz-league-card__title">{l.title}</h2>
                {l.description ? <p className="mgz-league-card__desc">{l.description}</p> : null}
                <div className="mgz-league-card__meta">
                  <span>{l.missions.length} مأموریت</span>
                  <span>آغاز: {faDate(l.startsAt)}</span>
                  <span>پایان: {faDate(l.endsAt)}</span>
                </div>
                <span className="mgz-league-card__more">دیدن لیگ و جدول</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
