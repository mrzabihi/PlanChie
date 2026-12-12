import Link from "next/link";
import { listPublishedVideos, seedVideoDemo } from "@planchie/core";

export const metadata = {
  title: "ویدئوهای مجلهٔ پلن‌چیه؟ — لحظه‌های کوتاه و روایت‌های بلند",
  description:
    "ویدئوهای کوتاه عمودی و روایت‌های بلند مجلهٔ پلن‌چیه؟ — لحظه‌هایی از تجربه‌های واقعی در شهر.",
};

function kindLabel(kind: "short" | "long"): string {
  return kind === "short" ? "لحظه کوتاه" : "روایت بلند";
}

function fmtDuration(sec: number | null): string {
  if (sec == null) return "";
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m === 0) return `${s} ثانیه`;
  return `${m} دقیقه و ${s} ثانیه`;
}

export default async function MagazineVideosPage() {
  seedVideoDemo();
  const videos = await listPublishedVideos();
  const isDev = process.env.NODE_ENV !== "production";

  return (
    <div className="mgz">
      <header className="mgz-band" aria-labelledby="mgz-video-title">
        <div className="container">
          <p className="mgz-eyebrow">ویدئوهای مجله</p>
          <h1 id="mgz-video-title" className="mgz-title">
            لحظه می‌بینی، پلن می‌چینی
          </h1>
          <p className="mgz-lead">
            لحظه‌های کوتاه عمودی برای یک نگاه سریع، و روایت‌های بلند برای غرق‌شدن در یک تجربه.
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
        <Link href="/magazine/videos" className="mgz-tab mgz-tab--active" aria-current="page">
          ویدئوها
        </Link>
        <Link href="/magazine/memories" className="mgz-tab">
          خاطره‌ها
        </Link>
        <Link href="/magazine/leagues" className="mgz-tab">
          لیگ‌ها
        </Link>
      </nav>

      <section className="container mgz-videos" aria-labelledby="mgz-videos-title">
        <div className="mgz-latest__head">
          <h2 id="mgz-videos-title" className="mgz-latest__title">
            ویدئوهای تازه
          </h2>
          <span className="mgz-latest__count">{videos.length} ویدئو</span>
        </div>

        {videos.length > 0 ? (
          <div className="mgz-videos__grid">
            {videos.map((v) => (
              <Link
                key={v.slug}
                href={`/magazine/videos/${v.slug}`}
                className={`mgz-video-card mgz-video-card--${v.orientation}`}
              >
                <span className="mgz-video-card__stage" aria-hidden="true">
                  <span className="mgz-video-card__play">▶</span>
                  {v.durationSec != null ? (
                    <span className="mgz-video-card__dur">{fmtDuration(v.durationSec)}</span>
                  ) : null}
                </span>
                <span className="mgz-video-card__body">
                  <span className="mgz-chiprow">
                    <span className="mgz-chip mgz-chip--strong">{kindLabel(v.kind)}</span>
                    <span className="mgz-chip mgz-chip--plain">نمونه</span>
                  </span>
                  <span className="mgz-video-card__title">{v.title}</span>
                  {v.caption ? <span className="mgz-video-card__caption">{v.caption}</span> : null}
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="mgz-empty">هنوز ویدئویی منتشر نشده است.</p>
        )}
      </section>
    </div>
  );
}
