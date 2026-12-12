import Link from "next/link";
import type { MagazineArticleView } from "@planchie/core";
import { landingUrl } from "@/lib/config/domains";
import { WorldIcon } from "@/components/ui/world-icon";

/**
 * «مجله» — the latest published editorial articles. The magazine read-surface
 * lives on the landing (planchie.com/magazine), so cards open in a new tab.
 */
export function HomeMagazine({ articles }: { articles: MagazineArticleView[] }) {
  return (
    <section className="home-mag2" aria-labelledby="mag2-title">
      <div className="sec-head">
        <div>
          <span className="eyebrow">مجله</span>
          <h2 id="mag2-title" className="sec-head__title">
            برای بعدی، اول بخوانیم
          </h2>
          <p className="sec-head__lead">روایت‌های واقعی از تجربه‌ها و آدم‌ها.</p>
        </div>
        <a
          href={landingUrl("/magazine")}
          target="_blank"
          rel="noopener noreferrer"
          className="sec-head__more"
        >
          خواندن مجله
        </a>
      </div>

      {articles.length > 0 ? (
        <div className="home-mag2__grid">
          {articles.map((a) => (
            <a
              key={a.slug}
              href={landingUrl(`/magazine/articles/${a.slug}`)}
              target="_blank"
              rel="noopener noreferrer"
              className="home-mag2__card"
            >
              <span className="home-mag2__world">
                <WorldIcon world={a.world ?? ""} size={14} />
                {a.world ?? "مجله"}
              </span>
              <h3 className="home-mag2__title">{a.title}</h3>
              <p className="home-mag2__lead">{a.lead}</p>
              <span className="home-mag2__meta">
                {a.authorLabel && <span>{a.authorLabel}</span>}
                {a.readingMinutes ? (
                  <>
                    {a.authorLabel && <span aria-hidden="true"> · </span>}
                    <span>{a.readingMinutes.toLocaleString("fa-IR")} دقیقه مطالعه</span>
                  </>
                ) : null}
              </span>
            </a>
          ))}
        </div>
      ) : (
        <p className="sample-note2">هنوز مطلبی منتشر نشده است.</p>
      )}

      <Link href="/plans/new" className="home-mag2__cta">
        این‌ها الهام گرفتنت — حالا یک پلن بساز
      </Link>
    </section>
  );
}
