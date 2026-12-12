import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicLeague, seedLeagueDemo, type LeagueStage } from "@planchie/core";
import LeagueActions from "./league-actions";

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

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const l = await getPublicLeague(slug);
  if (!l) return { title: "لیگ پیدا نشد — مجلهٔ پلن‌چیه؟" };
  return { title: `${l.title} — مجلهٔ پلن‌چیه؟`, description: l.description ?? l.goal ?? "" };
}

export default async function LeagueDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  seedLeagueDemo();
  const l = await getPublicLeague(slug);
  if (!l) notFound();

  return (
    <div className="mgz">
      <header className="mgz-band" aria-labelledby="league-detail-title">
        <div className="container">
          <p className="mgz-eyebrow">لیگ چالشی</p>
          <h1 id="league-detail-title" className="mgz-title">
            {l.title}
          </h1>
          <div className="mgz-chiprow">
            <span className="mgz-chip mgz-chip--strong">{STAGE_FA[l.stage]}</span>
            <span className="mgz-chip mgz-chip--plain">قواعد نسخهٔ {l.rulesVersion}</span>
            <span className="mgz-chip mgz-chip--plain">{l.memberCount} عضو</span>
          </div>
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
        <Link href="/magazine/leagues" className="mgz-tab" aria-current="page">
          لیگ‌ها
        </Link>
      </nav>

      <div className="container mgz-league-page">
        <div className="mgz-league-page__main">
          {l.goal ? (
            <section className="mgz-league-page__block">
              <h2 className="mgz-league-page__h">هدف فصل</h2>
              <p>{l.goal}</p>
            </section>
          ) : null}
          {l.description ? (
            <section className="mgz-league-page__block">
              <h2 className="mgz-league-page__h">دربارهٔ لیگ</h2>
              <p>{l.description}</p>
            </section>
          ) : null}

          <section className="mgz-league-page__block" aria-labelledby="missions-title">
            <h2 id="missions-title" className="mgz-league-page__h">
              مأموریت‌ها و امتیاز
            </h2>
            <ul className="mgz-missions">
              {l.missions.map((m) => (
                <li key={m.id} className="mgz-mission">
                  <span className="mgz-mission__points">{m.points} امتیاز</span>
                  <div>
                    <strong className="mgz-mission__title">{m.title}</strong>
                    {m.description ? <p className="mgz-mission__desc">{m.description}</p> : null}
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {l.judgingCriteria ? (
            <section className="mgz-league-page__block">
              <h2 className="mgz-league-page__h">معیار داوری</h2>
              <p>{l.judgingCriteria}</p>
            </section>
          ) : null}

          <section className="mgz-league-page__block" aria-labelledby="board-title">
            <h2 id="board-title" className="mgz-league-page__h">
              جدول رتبه‌بندی
            </h2>
            {l.leaderboard.length === 0 ? (
              <p className="mgz-empty">هنوز امتیازی ثبت نشده است.</p>
            ) : (
              <ol className="mgz-leaderboard">
                {l.leaderboard.map((r) => (
                  <li key={r.userId} className="mgz-leaderboard__row">
                    <span className="mgz-leaderboard__rank">{r.rank}</span>
                    <span className="mgz-leaderboard__name">{r.label}</span>
                    <span className="mgz-leaderboard__points">{r.totalPoints} امتیاز</span>
                    <span className="mgz-leaderboard__days">{r.activeDays} روز فعال</span>
                  </li>
                ))}
              </ol>
            )}
          </section>

          {l.recentSubmissions.length > 0 ? (
            <section className="mgz-league-page__block">
              <h2 className="mgz-league-page__h">آثار تأییدشدهٔ اخیر</h2>
              <ul className="mgz-league-recent">
                {l.recentSubmissions.map((s) => (
                  <li key={s.id} className="mgz-league-recent__item">
                    <strong>{s.title}</strong>
                    {s.publicPayload ? <p>{s.publicPayload}</p> : null}
                    <span className="mgz-chip mgz-chip--plain">{s.label}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <aside className="mgz-league-page__side">
          <div className="mgz-league-page__facts">
            <h2 className="mgz-league-page__h">جزئیات فصل</h2>
            <dl className="mgz-league-page__dl">
              <div>
                <dt>آغاز</dt>
                <dd>{faDate(l.startsAt)}</dd>
              </div>
              <div>
                <dt>پایان</dt>
                <dd>{faDate(l.endsAt)}</dd>
              </div>
              <div>
                <dt>منطقهٔ زمانی</dt>
                <dd>{l.timezone}</dd>
              </div>
              {l.prize ? (
                <div>
                  <dt>جایزه</dt>
                  <dd>{l.prize}</dd>
                </div>
              ) : null}
              {l.eligibility ? (
                <div>
                  <dt>شرایط حضور</dt>
                  <dd>{l.eligibility}</dd>
                </div>
              ) : null}
            </dl>
          </div>

          <LeagueActions leagueId={l.id} slug={l.slug} missions={l.missions} />

          <Link href="/magazine/leagues" className="mgz-video-page__back">
            بازگشت به لیگ‌ها
          </Link>
        </aside>
      </div>
    </div>
  );
}
