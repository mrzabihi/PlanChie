import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublishedArticle, seedMagazineDemo } from "@planchie/core";
import { WorldIcon } from "@/components/ui/world-icon";
import { AppLink } from "@/components/layout/app-link";

function faDate(iso: string | null): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("fa-IR", { dateStyle: "long", timeZone: "Asia/Tehran" }).format(
    new Date(iso),
  );
}

function loadArticle(slug: string) {
  seedMagazineDemo();
  // Public read only ever serves published articles (spec §7).
  return getPublishedArticle(slug);
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = await loadArticle(slug);
  if (!article) return { title: "مطلب پیدا نشد — مجلهٔ پلن‌چیه؟" };
  return {
    title: `${article.title} — مجلهٔ پلن‌چیه؟`,
    description: article.lead ?? `مطلبی از جهان ${article.world ?? "تجربه"} در مجلهٔ پلن‌چیه؟`,
  };
}

export default async function MagazineArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = await loadArticle(slug);
  if (!article) notFound();

  const hasPlanIdea = Boolean(article.planIdeaTitle);

  return (
    <div className="mgz">
      <div className="container container--prose">
        <nav className="mgz-back" aria-label="مسیر برگشت">
          <Link href="/magazine">← بازگشت به مجله</Link>
        </nav>

        <article className="mgz-article">
          <header className="mgz-article__head">
            <div className="mgz-chiprow">
              {article.world ? (
                <span className="mgz-chip">
                  <WorldIcon world={article.world} size={14} />
                  {article.world}
                </span>
              ) : null}
              <span className="mgz-chip mgz-chip--plain">
                {article.readingMinutes ? `${article.readingMinutes} دقیقه مطالعه` : "مطالعه"}
              </span>
            </div>
            <h1 className="mgz-article__title">{article.title}</h1>
            {article.lead ? <p className="mgz-article__lead">{article.lead}</p> : null}
            <div className="mgz-article__byline">
              <span className="mgz-byline-author">{article.authorLabel ?? "عضو پلن‌چیه؟"}</span>
              {article.publishedAt ? (
                <time dateTime={article.publishedAt} className="mgz-byline-date">
                  {faDate(article.publishedAt)}
                </time>
              ) : null}
            </div>
          </header>

          <div
            className="mgz-body"
            // The body is sanitized at write time by sanitizeBodyHtml on the
            // server — a dependency-free allowlist tokenizer with its own
            // XSS test suite (packages/core/src/magazine/sanitize.test.ts).
            dangerouslySetInnerHTML={{ __html: article.bodyHtml }}
          />

          {hasPlanIdea ? (
            <aside className="mgz-idea" aria-labelledby="mgz-idea-title">
              <p className="mgz-idea__eyebrow">از این مطلب به یک پلن برس</p>
              <h2 id="mgz-idea-title" className="mgz-idea__title">
                {article.planIdeaTitle}
              </h2>
              {article.planIdeaDescription ? (
                <p className="mgz-idea__desc">{article.planIdeaDescription}</p>
              ) : null}
              <div className="mgz-idea__actions">
                <AppLink
                  path={`/plans/new?from=m/${encodeURIComponent(article.slug)}&sourceArticleId=${encodeURIComponent(article.id)}`}
                  className="btn btn--lg"
                >
                  با این ایده پلن بساز
                </AppLink>
              </div>
              <p className="mgz-idea__note">
                برای ساخت پلن وارد می‌شوی؛ ایده به‌صورت پیش‌فرم در فرم ساخت پلن قرار می‌گیرد.
              </p>
            </aside>
          ) : null}
        </article>
      </div>
    </div>
  );
}