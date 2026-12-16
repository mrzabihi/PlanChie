"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getStamp, stampStickerSvgPath } from "@planchie/core/passport/catalog";
import { useMotionPreference } from "@/components/motion/motion-preference-provider";
import type { BookStamp, PassportBookData } from "@/lib/passport/book-types";

/**
 * The vintage passport book — an animated digital booklet.
 *
 * Owner directive 2026-12-14:
 *  - Exactly ≤ 10 stamps per page; order fixed by issuance time.
 *  - Smooth page turns; respect `prefers-reduced-motion`.
 *  - Tap a stamp → name / condition / date / serial / location / related
 *    experience.
 *  - Mobile: swipe + touch controls; desktop: prev/next keys + buttons.
 *  - Keyboard access + `focus visible`.
 *  - Empty state shows NO fake stamps — a short message to start real
 *    experiences.
 *  - A short landing animation on each successful receipt; a mute control for
 *    the (optional) subtle sound. No definitive receipt animation on failure.
 */

interface PassportBookProps {
  data: PassportBookData;
  /** True when the last sync failed — suppresses the receipt animation. */
  syncFailed?: boolean;
}

/** A single rendered stamp (SVG template filled server-side). */
function StampMark({
  stamp,
  onOpen,
  isNew,
}: {
  stamp: BookStamp;
  onOpen: () => void;
  isNew: boolean;
}) {
  const def = getStamp(stamp.stampId);
  const label = def?.nameFa ?? stamp.stampId;
  return (
    <button
      type="button"
      className={`passport-stamp${isNew ? " passport-stamp--new" : ""}`}
      onClick={onOpen}
      aria-label={`${label} — ${stamp.date} — سریال ${stamp.serial}`}
    >
      {/* The decorative sticker is a SEPARATE layer behind the stamp — it is
          identity/decoration for the subject, never the record of the event. */}
      <img
        className="passport-stamp__sticker"
        src={stampStickerSvgPath(stamp.stampId)}
        alt=""
        aria-hidden="true"
        width={512}
        height={512}
        loading="lazy"
        decoding="async"
      />
      <img
        className="passport-stamp__img"
        src={`/api/passport/stamps/${stamp.stampId}/svg`}
        alt=""
        width={512}
        height={512}
        loading="lazy"
        decoding="async"
      />
      <span className="passport-stamp__serial" aria-hidden="true">
        NO. {stamp.serial}
      </span>
    </button>
  );
}

/** The detail panel for a tapped stamp. */
function StampDetail({
  stamp,
  onClose,
}: {
  stamp: BookStamp;
  onClose: () => void;
}) {
  const def = getStamp(stamp.stampId);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="passport-detail"
      role="dialog"
      aria-modal="true"
      aria-labelledby="passport-detail-title"
    >
      <div className="passport-detail__card">
        <button
          ref={closeRef}
          type="button"
          className="passport-detail__close"
          onClick={onClose}
          aria-label="بستن جزئیات مُهر"
        >
          ×
        </button>
        <div className="passport-detail__mark">
          <img
            src={`/api/passport/stamps/${stamp.stampId}/svg`}
            alt=""
            width={512}
            height={512}
            decoding="async"
          />
        </div>
        <h2 id="passport-detail-title" className="passport-detail__title">
          {def?.nameFa ?? stamp.stampId}
        </h2>
        <p className="passport-detail__en">{def?.titleEn ?? ""}</p>
        <dl className="passport-detail__meta">
          <div>
            <dt>شرط دریافت</dt>
            <dd>{def?.conditionFa ?? "—"}</dd>
          </div>
          <div>
            <dt>تاریخ دریافت</dt>
            <dd>{stamp.date}</dd>
          </div>
          <div>
            <dt>سریال</dt>
            <dd dir="ltr">NO. {stamp.serial}</dd>
          </div>
          {stamp.city ? (
            <div>
              <dt>مکان</dt>
              <dd>{stamp.city}</dd>
            </div>
          ) : null}
          {stamp.planId ? (
            <div>
              <dt>تجربهٔ مرتبط</dt>
              <dd>
                <a href={`/plans/${stamp.planId}`} className="passport-detail__link">
                  مشاهدهٔ پلن
                </a>
              </dd>
            </div>
          ) : null}
        </dl>
      </div>
    </div>
  );
}

/** The empty state — no fake stamps, just an invitation to start. */
function EmptyBook() {
  return (
    <div className="passport-empty" role="status">
      <div className="passport-empty__mark" aria-hidden="true">
        <img
          src="/passport/v2/core-achievements/stamps/svg/PC-001.svg"
          alt=""
          width={160}
          height={160}
        />
      </div>
      <h2 className="passport-empty__title">گذرنامه‌ات هنوز خالی است</h2>
      <p className="passport-empty__lead">
        با اولین تجربهٔ واقعی، اولین مُهر روی این صفحه می‌نشیند. عجله‌ای نیست — گذرنامه با
        تجربه‌های واقعی پر می‌شود، نه با کارهای تکراری.
      </p>
      <a href="/discover" className="btn btn--soft">
        کشف تجربه‌ها
      </a>
    </div>
  );
}

export function PassportBook({ data, syncFailed = false }: PassportBookProps) {
  const { resolved: motion } = useMotionPreference();
  const simple = motion === "reduce";
  const [pageIndex, setPageIndex] = useState(0);
  const [openStamp, setOpenStamp] = useState<BookStamp | null>(null);
  const [muted, setMuted] = useState(true);
  const [landed, setLanded] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const bookRef = useRef<HTMLDivElement>(null);

  const pages = data.pages;
  const pageCount = pages.length;
  const current = pages[pageIndex] ?? null;
  const newSet = useMemo(() => new Set(data.newlyIssued), [data.newlyIssued]);

  // On a new issuance, open the page that holds the newest stamp.
  useEffect(() => {
    if (data.newlyIssued.length === 0) return;
    const lastIdx = pages.length - 1;
    if (lastIdx >= 0) setPageIndex(lastIdx);
    if (!syncFailed) {
      setLanded(true);
      const t = setTimeout(() => setLanded(false), 1200);
      return () => clearTimeout(t);
    }
  }, [data.newlyIssued, pages.length, syncFailed]);

  const goPrev = useCallback(() => {
    setPageIndex((i) => Math.max(0, i - 1));
  }, []);
  const goNext = useCallback(() => {
    setPageIndex((i) => Math.min(pageCount - 1, i + 1));
  }, [pageCount]);

  // Keyboard: ← / → (RTL-aware: in RTL, ArrowLeft = next).
  useEffect(() => {
    const el = bookRef.current;
    if (!el) return;
    const onKey = (e: KeyboardEvent) => {
      if (openStamp) return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goPrev();
      }
    };
    el.addEventListener("keydown", onKey);
    return () => el.removeEventListener("keydown", onKey);
  }, [goNext, goPrev, openStamp]);

  // Touch swipe.
  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartX.current;
    touchStartX.current = null;
    if (start === null) return;
    const end = e.changedTouches[0]?.clientX ?? start;
    const dx = end - start;
    if (Math.abs(dx) < 48) return;
    // RTL: swipe right (dx>0) → next page; swipe left → prev.
    if (dx > 0) goNext();
    else goPrev();
  };

  if (pageCount === 0) {
    return (
      <div className="passport-book passport-book--empty">
        <EmptyBook />
      </div>
    );
  }

  // ST06 — simple mode: reduced motion shows every page stacked and readable,
  // with no page-turn animation and no landing animation.
  if (simple) {
    return (
      <div className="passport-book passport-book--simple" aria-roledescription="کتاب گذرنامه">
        {pages.map((page) => (
          <div key={page.pageNo} className="passport-book__page passport-book__page--simple">
            <div className="passport-book__paper">
              <div className="passport-book__head">
                <span className="passport-book__brand">PLANChie PASSPORT</span>
                <span className="passport-book__class">CLASS I</span>
              </div>
              <div className="passport-book__grid">
                {page.stamps.map((stamp) => (
                  <StampMark
                    key={stamp.stampId}
                    stamp={stamp}
                    isNew={false}
                    onOpen={() => setOpenStamp(stamp)}
                  />
                ))}
              </div>
              <div className="passport-book__foot">
                <span>صفحهٔ {page.pageNo}</span>
                <span>{page.stamps.length} از ۱۰ مُهر</span>
              </div>
            </div>
          </div>
        ))}
        {openStamp ? <StampDetail stamp={openStamp} onClose={() => setOpenStamp(null)} /> : null}
      </div>
    );
  }

  return (
    <div className="passport-book" ref={bookRef} tabIndex={0} aria-roledescription="کتاب گذرنامه">
      <div className="passport-book__toolbar">
        <button
          type="button"
          className="passport-book__nav"
          onClick={goPrev}
          disabled={pageIndex === 0}
          aria-label="صفحهٔ قبل"
        >
          ‹
        </button>
        <span className="passport-book__pageno" aria-live="polite">
          صفحهٔ {pageIndex + 1} از {pageCount}
        </span>
        <button
          type="button"
          className="passport-book__nav"
          onClick={goNext}
          disabled={pageIndex >= pageCount - 1}
          aria-label="صفحهٔ بعد"
        >
          ›
        </button>
        <button
          type="button"
          className="passport-book__mute"
          onClick={() => setMuted((m) => !m)}
          aria-pressed={muted}
          aria-label={muted ? "روشن کردن صدا" : "بی‌صدا کردن"}
        >
          {muted ? "🔇" : "🔊"}
        </button>
      </div>

      <div
        className={`passport-book__page${landed ? " passport-book__page--landed" : ""}`}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        aria-live="polite"
      >
        <div className="passport-book__paper">
          <div className="passport-book__head">
            <span className="passport-book__brand">PLANChie PASSPORT</span>
            <span className="passport-book__class">CLASS I</span>
          </div>
          <div className="passport-book__grid">
            {current?.stamps.map((stamp) => (
              <StampMark
                key={stamp.stampId}
                stamp={stamp}
                isNew={newSet.has(stamp.stampId)}
                onOpen={() => setOpenStamp(stamp)}
              />
            ))}
          </div>
          <div className="passport-book__foot">
            <span>صفحهٔ {current?.pageNo ?? pageIndex + 1}</span>
            <span>{current?.stamps.length ?? 0} از ۱۰ مُهر</span>
          </div>
        </div>
      </div>

      {openStamp ? <StampDetail stamp={openStamp} onClose={() => setOpenStamp(null)} /> : null}
    </div>
  );
}
