import Link from "next/link";
import { listPublishedMemories, seedMemoryDemo } from "@planchie/core";

export const metadata = {
  title: "خاطره‌های اعضا | مجلهٔ پلن‌چیه؟",
  description: "خاطره‌هایی که اعضا با رضایت صریح خودشان برای انتشار عمومی سپرده‌اند",
};

/**
 * Public listing of consented, published member memories (spec §7). Only
 * `published` memories surface here — a private memory is unreachable even by
 * its exact id.
 */
export default async function MemoriesPage() {
  seedMemoryDemo();
  const items = await listPublishedMemories();

  return (
    <div className="mgz">
      <header className="mgz-band" aria-labelledby="memories-title">
        <div className="container">
          <p className="mgz-eyebrow">روایت اعضا</p>
          <h1 id="memories-title" className="mgz-title">
            خاطره‌های اعضا
          </h1>
          <p className="mgz-lead">
            خاطره‌هایی که نویسنده‌شان با رضایت صریح برای انتشار عمومی سپرده است.
          </p>
        </div>
      </header>

      <nav className="container mgz-tabs" aria-label="بخش‌های مجله">
        <Link href="/magazine" className="mgz-tab">
          مطلب‌ها
        </Link>
        <Link href="/magazine/videos" className="mgz-tab">
          ویدئوها
        </Link>
        <Link href="/magazine/memories" className="mgz-tab mgz-tab--active" aria-current="page">
          خاطره‌ها
        </Link>
        <Link href="/magazine/leagues" className="mgz-tab">
          لیگ‌ها
        </Link>
      </nav>

      <div className="container">
        {items.length === 0 ? (
          <p className="mgz-empty">هنوز خاطرهٔ عمومی‌ای منتشر نشده است.</p>
        ) : (
          <div className="mgz-memories">
            {items.map((m) => (
              <Link key={m.id} href={`/magazine/memories/${m.id}`} className="mgz-memory-card">
                {m.publicMedia[0] ? (
                  <img
                    className="mgz-memory-card__thumb"
                    src={`${m.publicMedia[0].url}?variant=thumb`}
                    alt=""
                    loading="lazy"
                  />
                ) : null}
                <div className="mgz-memory-card__meta">
                  <span className="mgz-chip">{m.authorLabel}</span>
                  <span className="mgz-chip mgz-chip--plain">
                    {new Intl.DateTimeFormat("fa-IR", {
                      dateStyle: "long",
                      timeZone: "Asia/Tehran",
                    }).format(new Date(m.publishedAt))}
                  </span>
                </div>
                <h2 className="mgz-memory-card__title">{m.publicTitle}</h2>
                <p className="mgz-memory-card__body">{m.publicBody}</p>
                <span className="mgz-memory-card__more">خواندن خاطره</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
