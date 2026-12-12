import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublishedVideoBySlug, seedVideoDemo } from "@planchie/core";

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

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const v = await getPublishedVideoBySlug(slug);
  if (!v) return { title: "ویدئو پیدا نشد — مجلهٔ پلن‌چیه؟" };
  return {
    title: `${v.title} — مجلهٔ پلن‌چیه؟`,
    description: v.caption ?? `ویدئویی از مجلهٔ پلن‌چیه؟`,
  };
}

export default async function MagazineVideoPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  seedVideoDemo();
  const v = await getPublishedVideoBySlug(slug);
  if (!v) notFound();

  const isDev = process.env.NODE_ENV !== "production";

  return (
    <div className="mgz">
      <header className="mgz-band" aria-labelledby="mgz-video-page-title">
        <div className="container">
          <p className="mgz-eyebrow">{kindLabel(v.kind)}</p>
          <h1 id="mgz-video-page-title" className="mgz-title">
            {v.title}
          </h1>
          {v.caption ? <p className="mgz-lead">{v.caption}</p> : null}
          {isDev ? (
            <p className="mgz-devnote">این ویدئو نمونهٔ توسعه است و دادهٔ واقعی محسوب نمی‌شود.</p>
          ) : null}
        </div>
      </header>

      <div className="container mgz-video-page">
        <div
          className={`mgz-video-page__player mgz-video-page__player--${v.orientation}`}
          data-orientation={v.orientation}
        >
          {/* Native controls: playback works without JavaScript. */}
          <video
            controls
            playsInline
            preload="metadata"
            src={v.mediaUrl ?? undefined}
            poster={v.posterUrl ?? undefined}
            className="mgz-video-page__media"
          >
            {v.captionsUrl ? (
              <track kind="captions" src={v.captionsUrl} srcLang="fa" label="فارسی" default />
            ) : null}
            مرورگر تو از پخش ویدئو پشتیبانی نمی‌کند.
          </video>
        </div>

        <aside className="mgz-video-page__meta" aria-label="جزئیات ویدئو">
          <div className="mgz-chiprow">
            <span className="mgz-chip mgz-chip--strong">{kindLabel(v.kind)}</span>
            {v.isSponsored ? (
              <span className="mgz-chip mgz-chip--plain">حمایت‌شده</span>
            ) : null}
          </div>
          <dl className="mgz-video-page__facts">
            <div>
              <dt>سازنده</dt>
              <dd>{v.creatorLabel}</dd>
            </div>
            {v.durationSec != null ? (
              <div>
                <dt>مدت</dt>
                <dd>{fmtDuration(v.durationSec)}</dd>
              </div>
            ) : null}
            {v.publishedAt ? (
              <div>
                <dt>تاریخ انتشار</dt>
                <dd>
                  {new Intl.DateTimeFormat("fa-IR", {
                    dateStyle: "long",
                    timeZone: "Asia/Tehran",
                  }).format(new Date(v.publishedAt))}
                </dd>
              </div>
            ) : null}
          </dl>
          <Link href="/magazine/videos" className="mgz-video-page__back">
            بازگشت به ویدئوها
          </Link>
        </aside>
      </div>
    </div>
  );
}
