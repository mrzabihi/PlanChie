import type { Metadata } from "next";
import { getPublicShare } from "@planchie/core";
import "./share.css";

/**
 * PS07 — public, read-only share card.
 *
 * Deliberately OUTSIDE the (product) route group so it renders with the bare
 * root shell (no sidebar / bottom-nav), like a share card. `force-dynamic`:
 * a link can be revoked at any moment and must never be cached.
 *
 * The page renders ONLY the redacted card snapshot the owner allowlisted —
 * never invite data, birth date, QR, exact address, phone, email, or national
 * id. A revoked, expired, or unknown token shows the same generic "not found"
 * state (never reveals whether the token existed).
 */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "یادگاری تجربه | پلن‌چیه؟",
  robots: { index: false, follow: false },
};

export default async function SharePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const result = await getPublicShare(token);

  if (!result) {
    return (
      <div className="share-page">
        <div className="share-card share-card--missing">
          <h1 className="share-card__title">این یادگاری در دسترس نیست</h1>
          <p className="share-card__lead">لینک باطل شده یا دیگر معتبر نیست.</p>
        </div>
      </div>
    );
  }

  const { card } = result;
  const meta = [card.world, card.date, card.city, card.venue].filter(Boolean);

  return (
    <div className="share-page">
      <article className="share-card" aria-labelledby="share-card-title">
        <span className="share-card__eyebrow">یادگاری تجربه</span>
        <h1 id="share-card-title" className="share-card__title">
          {card.title ?? "یک تجربهٔ ثبت‌شده"}
        </h1>
        {meta.length > 0 ? (
          <p className="share-card__meta">{meta.join(" · ")}</p>
        ) : null}
        {card.stamp ? (
          <span className="share-card__stamp">{card.stamp}</span>
        ) : null}
        {card.displayName ? (
          <p className="share-card__by">از طرف {card.displayName}</p>
        ) : null}
        <p className="share-card__foot">پلن‌چیه؟ — از یه کاری کنیم، یه پلن واقعی</p>
      </article>
    </div>
  );
}
