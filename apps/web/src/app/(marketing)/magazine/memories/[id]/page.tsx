import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublishedMemory, seedMemoryDemo } from "@planchie/core";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = await getPublishedMemory(id);
  if (!m) return { title: "خاطره پیدا نشد | مجلهٔ پلن‌چیه؟" };
  return { title: `${m.publicTitle} | مجلهٔ پلن‌چیه؟`, description: m.publicBody.slice(0, 160) };
}

/**
 * Public read of a single consented memory. `getPublishedMemory` returns null
 * for anything not `published` — so a private memory 404s here by design.
 */
export default async function MemoryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  seedMemoryDemo();
  const m = await getPublishedMemory(id);
  if (!m) notFound();

  return (
    <div className="mgz">
      <header className="mgz-band" aria-labelledby="memory-detail-title">
        <div className="container">
          <p className="mgz-eyebrow">خاطرهٔ عضو</p>
          <h1 id="memory-detail-title" className="mgz-title">
            {m.publicTitle}
          </h1>
        </div>
      </header>

      <article className="container mgz-memory-detail">
        <div className="mgz-memory-detail__meta">
          <span className="mgz-chip">{m.authorLabel}</span>
          <span className="mgz-chip mgz-chip--plain">
            {new Intl.DateTimeFormat("fa-IR", {
              dateStyle: "long",
              timeZone: "Asia/Tehran",
            }).format(new Date(m.publishedAt))}
          </span>
        </div>
        <p className="mgz-memory-detail__body">{m.publicBody}</p>
        {m.publicMedia.length > 0 ? (
          <ul className="mgz-memory-detail__media" aria-label="عکس‌های خاطره">
            {m.publicMedia.map((media) => (
              <li key={media.url} className="mgz-memory-detail__media-item">
                {/* Served by the live-gated route: a revoke closes this image at once. */}
                <img
                  className="mgz-memory-detail__img"
                  src={media.url}
                  alt={m.publicTitle}
                  loading="lazy"
                />
              </li>
            ))}
          </ul>
        ) : null}
        <Link href="/magazine/memories" className="mgz-video-page__back">
          بازگشت به خاطره‌ها
        </Link>
      </article>
    </div>
  );
}
