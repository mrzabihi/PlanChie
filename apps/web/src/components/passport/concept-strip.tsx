import { conceptStickerSvgPath, type ConceptDefinition } from "@planchie/core/passport/concepts";

/**
 * A decorative strip of concept stickers for the worlds the user has actually
 * experienced. These are identity/decoration only — never a badge, never a
 * record of an event. The stamp is the record; the sticker is the theme.
 */
export function ConceptStrip({ concepts }: { concepts: readonly ConceptDefinition[] }) {
  if (concepts.length === 0) return null;
  return (
    <section className="concept-strip" aria-labelledby="concept-strip-title">
      <h2 id="concept-strip-title" className="concept-strip__title">
        استیکرهای دنیاهای تو
      </h2>
      <p className="concept-strip__lead">
        این‌ها فقط تزئین‌اند و نشانهٔ دنیاهایی که در آن‌ها تجربه داشته‌ای؛ ثبت هر تجربه
        فقط با مُهر انجام می‌شود.
      </p>
      <ul className="concept-strip__list">
        {concepts.map((c) => (
          <li key={c.id} className="concept-strip__item">
            <img
              className="concept-strip__img"
              src={conceptStickerSvgPath(c.id)}
              alt=""
              aria-hidden="true"
              width={96}
              height={96}
              loading="lazy"
              decoding="async"
            />
            <span className="concept-strip__label">{c.nameFa}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
