import Link from "next/link";
import type { MagazineArticleView } from "@planchie/core";
import { landingUrl } from "@/lib/config/domains";
import { WorldIcon } from "@/components/ui/world-icon";
import { IconArrowLeft } from "@/components/ui/icons";

/**
 * «مجله» — the latest published editorial articles.
 *
 * The magazine read-surface lives on the landing (planchie.com/magazine), so
 * cards open in a new tab. Each card is a single link (no nested interactive
 * elements); the whole surface is clickable and the arrow is the affordance.
 *
 * Covers are the seven World clay illustrations (transparent art) floated on a
 * warm gradient — never cropped with object-fit: cover, which would clip the
 * illustration. A world with no art falls back to its line icon on the same
 * gradient, so a card is never blank.
 */

/** World id → optimized cover (transparent clay art, 800px webp). */
const WORLD_COVER: Record<string, string> = {
  آرامش: "/assets/magazine/world-calm.webp",
  ماجراجویی: "/assets/magazine/world-adventure.webp",
  اجتماعی: "/assets/magazine/world-social.webp",
  خلاقیت: "/assets/magazine/world-creativity.webp",
  فرهنگ: "/assets/magazine/world-culture.webp",
  طبیعت: "/assets/magazine/world-nature.webp",
  شبانه: "/assets/magazine/world-night.webp",
};

function coverFor(world: string | null): string | null {
  if (!world) return null;
  return WORLD_COVER[world] ?? null;
}

export function HomeMagazine({ articles }: { articles: MagazineArticleView[] }) {
  return (
    <section className="home-mag2" aria-labelledby="mag2-title">
      <div className="sec-head">
        <div>
          <span className="eyebrow">مجله</span>
          <h2 id="mag2-title" className="sec-head__title">
            برای بعدی، اول بخوانیم
          </h2>
          <p className="sec-head__lead">روایت‌های واقعی از تجربه‌ها و آدم‌ها</p>
        </div>
        <a
          href={landingUrl("/magazine")}
          target="_blank"
          rel="noopener noreferrer"
          className="sec-head__more home-mag2__more"
        >
          خواندن مجله
          <IconArrowLeft size={15} className="home-mag2__more-arrow" />
        </a>
      </div>

      {articles.length > 0 ? (
        <div className="home-mag2__grid">
          {articles.map((a) => {
            const cover = coverFor(a.world);
            return (
              <a
                key={a.slug}
                href={landingUrl(`/magazine/articles/${a.slug}`)}
                target="_blank"
                rel="noopener noreferrer"
                className="home-mag2__card"
              >
                <span className="home-mag2__media" aria-hidden="true">
                  {cover ? (
                    <img
                      src={cover}
                      alt=""
                      width={800}
                      height={533}
                      loading="lazy"
                      decoding="async"
                      className="home-mag2__cover"
                    />
                  ) : (
                    <span className="home-mag2__cover-fallback">
                      <WorldIcon world={a.world ?? ""} size={44} />
                    </span>
                  )}
                  <span className="home-mag2__chip">
                    <WorldIcon world={a.world ?? ""} size={13} />
                    {a.world ?? "مجله"}
                  </span>
                </span>

                <span className="home-mag2__body">
                  <h3 className="home-mag2__title">{a.title}</h3>
                  {a.lead ? <p className="home-mag2__lead">{a.lead}</p> : null}
                  <span className="home-mag2__meta">
                    {a.authorLabel ? <span>{a.authorLabel}</span> : null}
                    {a.readingMinutes ? (
                      <>
                        {a.authorLabel ? <span aria-hidden="true"> · </span> : null}
                        <span>{a.readingMinutes.toLocaleString("fa-IR")} دقیقه مطالعه</span>
                      </>
                    ) : null}
                    <IconArrowLeft size={15} className="home-mag2__arrow" />
                  </span>
                </span>
              </a>
            );
          })}
        </div>
      ) : (
        <p className="sample-note2">هنوز مطلبی منتشر نشده است</p>
      )}

      <Link href="/plans/new" className="home-mag2__invite">
        <span className="home-mag2__invite-text">این‌ها الهام گرفتنت؛ حالا یک پلن بساز</span>
        <IconArrowLeft size={16} className="home-mag2__invite-arrow" />
      </Link>
    </section>
  );
}
