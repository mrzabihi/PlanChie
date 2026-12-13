"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import type { HomeSlide } from "./home-data";

/**
 * Multi-banner hero (هیروی چندبنری). Native scroll-snap on a forced-LTR track
 * keeps `scrollLeft` deterministic across RTL browsers (and gives swipe, drag
 * and trackpad scrolling for free); each slide's own content stays RTL.
 * Autoplay is OFF by default (PlanChie-Simo.md › هیروی چندبنری).
 */
export function HomeHero({ slides }: { slides: HomeSlide[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  const updateIndex = useCallback(() => {
    const el = trackRef.current;
    if (!el || el.clientWidth === 0) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    setIndex(Math.max(0, Math.min(slides.length - 1, i)));
  }, [slides.length]);

  const goTo = useCallback(
    (i: number) => {
      const el = trackRef.current;
      if (!el) return;
      const clamped = Math.max(0, Math.min(slides.length - 1, i));
      el.scrollTo({ left: clamped * el.clientWidth, behavior: "smooth" });
    },
    [slides.length],
  );

  // Keyboard navigation (RTL arrows: → is next, ← is previous).
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        goTo(index + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goTo(index - 1);
      }
    };
    el.addEventListener("keydown", onKey);
    return () => el.removeEventListener("keydown", onKey);
  }, [index, goTo]);

  if (slides.length === 0) return null;

  return (
    <div className="hero-slides">
      <h1 className="sr-only">پلن‌چیه؟ — خانه</h1>
      <div
        className="hero-slides__track"
        ref={trackRef}
        onScroll={updateIndex}
        role="region"
        aria-roledescription="اسلایدشو"
        aria-label="پلن‌چیه؟"
      >
        {slides.map((s, i) => (
          <article
            className="hero-slide"
            key={s.id}
            aria-roledescription="اسلاید"
            aria-label={`${i + 1} از ${slides.length}`}
            aria-hidden={i !== index}
          >
            <div className="hero-slide__art">
              <picture>
                <source media="(min-width: 700px)" srcSet={s.desktop} />
                <Image
                  src={s.mobile}
                  alt={s.alt}
                  width={1536}
                  height={1024}
                  priority={i === 0}
                  sizes="(max-width: 699px) 92vw, 640px"
                />
              </picture>
            </div>
            <div className="hero-slide__copy">
              <h2 className="hero-slide__title">{s.title}</h2>
              <p className="hero-slide__lead">{s.lead}</p>
              <Link href={s.href} className="btn btn--soft" tabIndex={i === index ? 0 : -1}>
                {s.cta}
              </Link>
            </div>
          </article>
        ))}
      </div>

      {slides.length > 1 && (
        <div className="hero-slides__controls">
          <button
            type="button"
            className="hero-slides__arrow"
            aria-label="اسلاید بعدی"
            onClick={() => goTo(index + 1)}
            disabled={index >= slides.length - 1}
          >
            ›
          </button>
          <div className="hero-slides__dots">
            {slides.map((s, i) => (
              <button
                type="button"
                key={s.id}
                className={`hero-slides__dot${i === index ? " is-active" : ""}`}
                aria-label={`رفتن به اسلاید ${i + 1}`}
                aria-current={i === index ? "true" : undefined}
                onClick={() => goTo(i)}
              />
            ))}
          </div>
          <button
            type="button"
            className="hero-slides__arrow"
            aria-label="اسلاید قبلی"
            onClick={() => goTo(index - 1)}
            disabled={index <= 0}
          >
            ‹
          </button>
        </div>
      )}
    </div>
  );
}
