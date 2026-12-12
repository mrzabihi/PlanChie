import Link from "next/link";
import { getShowcase, listPublishedArticles, seedMagazineDemo, type MagazineArticleView } from "@planchie/core";
import { WorldIcon } from "@/components/ui/world-icon";

export const metadata = {
  title: "مجلهٔ پلن‌چیه؟ — مطلب‌ها و ایده‌هایی که به پلن می‌رسند",
  description:
    "ویترین مجلهٔ پلن‌چیه؟: گزارش‌ها، مسیرهای پیشنهادی و روایت‌های اعضا از تجربه‌های واقعی در شهر — با ایده‌ی پلن برای هر مطلب.",
};

function faDate(iso: string | null): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("fa-IR", { dateStyle: "long", timeZone: "Asia/Tehran" }).format(
    new Date(iso),
  );
}

function WorldChip({ world }: { world: string | null }) {
  if (!world) return null;
  return (
    <span className="mgz-chip">
      <WorldIcon world={world} size={14} />
      {world}
    </span>
  );
}

function Meta({ article, withAuthor = true }: { article: MagazineArticleView; withAuthor?: boolean }) {
  const parts = [
    withAuthor && article.authorLabel ? article.authorLabel : null,
    article.readingMinutes ? `${article.readingMinutes} دقیقه مطالعه` : null,
    article.publishedAt ? faDate(article.publishedAt) : null,
  ].filter(Boolean);
  return <div className="mgz-meta">{parts.join(" · ")}</div>;
}

/** The ویترین: showcase slots + the latest published stack. */
export default async function MagazinePage() {
  seedMagazineDemo();

  const slots = await getShowcase();
  const published = (await listPublishedArticles(50))
    .slice()
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
  const bySlug = new Map(published.map((a) => [a.slug, a]));

  const heroSlot = slots.find((s) => s.slotKey === "hero");
  const hero = heroSlot ? bySlug.get(heroSlot.articleSlug) ?? null : null;
  const companionSlugs = slots
    .filter((s) => s.slotKey.startsWith("companion"))
    .map((s) => s.articleSlug);
  const companions = companionSlugs
    .map((slug) => bySlug.get(slug))
    .filter((a): a is MagazineArticleView => Boolean(a));

  const slotted = new Set(slots.map((s) => s.articleSlug));
  const latest = published.filter((a) => !slotted.has(a.slug));

  const isDev = process.env.NODE_ENV !== "production";

  return (
    <div className="mgz">
      <header className="mgz-band" aria-labelledby="mgz-title">
        <div className="container">
          <p className="mgz-eyebrow">مجلهٔ پلن‌چیه؟</p>
          <h1 id="mgz-title" className="mgz-title">
            مطلب می‌خوانی، پلن می‌چینی
          </h1>
          <p className="mgz-lead">
            گزارش‌های تحریریه، روایت‌های اعضا و ایده‌هایی که از هر مطلب به یک پلن واقعی می‌رسند.
          </p>
          {isDev ? (
            <p className="mgz-devnote">
              این محتوا نمونهٔ توسعه است و دادهٔ واقعی محسوب نمی‌شود.
            </p>
          ) : null}
        </div>
      </header>

      <nav className="container mgz-tabs" aria-label="بخش‌های مجله">
        <Link href="/magazine" className="mgz-tab mgz-tab--active" aria-current="page">
          مطلب‌ها
        </Link>
        <Link href="/magazine/videos" className="mgz-tab">
          ویدئوها
        </Link>
        <Link href="/magazine/memories" className="mgz-tab">
          خاطره‌ها
        </Link>
        <Link href="/magazine/leagues" className="mgz-tab">
          لیگ‌ها
        </Link>
      </nav>

      {hero ? (
        <section className="container mgz-showcase" aria-label="ویترین">
          <Link href={`/magazine/articles/${hero.slug}`} className="mgz-hero">
            <div className="mgz-hero__copy">
              <div className="mgz-chiprow">
                <span className="mgz-chip mgz-chip--strong">پیشنهاد سردبیر</span>
                <WorldChip world={hero.world} />
              </div>
              <h2 className="mgz-hero__title">{hero.title}</h2>
              <p className="mgz-hero__lead">{hero.lead}</p>
              <Meta article={hero} />
            </div>
            <span className="mgz-hero__cta" aria-hidden="true">
              مطلب را بخوان ←
            </span>
          </Link>
        </section>
      ) : null}

      {companions.length > 0 ? (
        <section className="container mgz-companions" aria-label="همراه ویترین">
          {companions.map((a) => (
            <Link key={a.slug} href={`/magazine/articles/${a.slug}`} className="mgz-card">
              <div className="mgz-chiprow">
                <WorldChip world={a.world} />
              </div>
              <h2 className="mgz-card__title">{a.title}</h2>
              <p className="mgz-card__lead">{a.lead}</p>
              <Meta article={a} />
            </Link>
          ))}
        </section>
      ) : null}

      {latest.length > 0 ? (
        <section className="container mgz-latest" aria-labelledby="mgz-latest-title">
          <div className="mgz-latest__head">
            <h2 id="mgz-latest-title" className="mgz-latest__title">
              تازه‌های مجله
            </h2>
            <span className="mgz-latest__count">{latest.length} مطلب</span>
          </div>
          <div className="mgz-grid">
            {latest.map((a) => (
              <Link key={a.slug} href={`/magazine/articles/${a.slug}`} className="mgz-card">
                <div className="mgz-chiprow">
                  <WorldChip world={a.world} />
                </div>
                <h3 className="mgz-card__title">{a.title}</h3>
                <p className="mgz-card__lead">{a.lead}</p>
                <Meta article={a} />
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}