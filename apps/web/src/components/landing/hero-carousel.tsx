"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { Reveal } from "@/components/motion/reveal";
import { useGsap } from "@/components/motion/use-gsap";
import { AppLink } from "@/components/layout/app-link";
import { HeroArt } from "@/components/landing/hero-art";
import { HERO_FEATURES } from "@/lib/brand";

/**
 * The five-banner hero — a W3C Carousel Pattern carousel (slides as groups):
 * one landmark with a slide counter, prev/next + slide-picker buttons, a
 * pause toggle for auto-rotation, keyboard Left/Right/Home/End (RTL-aware),
 * native swipe on touch and pointer-drag on mouse. Only the active slide is
 * exposed to the accessibility tree and tab order (`aria-hidden` + `inert`).
 * Slide 1 is the existing hero, unchanged — refine, don't redesign.
 */

const FA = ["۱", "۲", "۳", "۴", "۵"];
const AUTO_MS = 6000;

type Slide = {
  /** Short name used by picker buttons and aria-labels. */
  label: string;
  eyebrow: string;
  title: ReactNode;
  sub: string;
  ctas: { label: string; path: string; ghost?: boolean }[];
  /** Slide 1 only: the three capability chips under the CTAs. */
  note?: boolean;
  art: {
    src: string;
    alt: string;
    width: number;
    height: number;
  };
};

const SLIDES: Slide[] = [
  {
    label: "شروع؛ از یک فکر کوچیک، یک پلن واقعی",
    eyebrow: "کشف تجربه · ساختن پلن · دور هم بودن",
    title: (
      <>
        یه فکر کوچیک،
        <br />
        یه <span className="lp-mark">پلن واقعی</span>
      </>
    ),
    sub: "تجربه‌های تازه را کشف کن، با آدم‌های هم‌علاقه هماهنگ شو و از یک ایده‌ی ساده یک دورهمی واقعی بساز.",
    ctas: [
      { label: "پلن‌های تازه را کشف کن", path: "/discover" },
      { label: "یه پلن بساز", path: "/plans/new", ghost: true },
    ],
    note: true,
    art: {
      src: "/brand/story/hero-idea-to-real-plan.png",
      alt: "کاراکتر پلن‌چیه؟ در سه قدم: کشف یک ایده، ساختن پلن، و دور هم جمع شدن",
      width: 1774,
      height: 887,
    },
  },
  {
    label: "کشف تجربه‌های تازه",
    eyebrow: "کشف تجربه",
    title: (
      <>
        وقت خوبِ بعدیت،
        <br />
        یه گوشه‌ی شهر <span className="lp-mark">منتظرته</span>
      </>
    ),
    sub: "هفت جهان تجربه؛ از طبیعت تا خلاقیت. کشف و گشتن آزاد است — بدون ثبت‌نام.",
    ctas: [{ label: "پلن‌های تازه را کشف کن", path: "/discover" }],
    art: {
      src: "/brand/hero/02-city-1536.webp",
      alt: "تصویرسازی کشف تجربه‌های تازه: ذره‌بین بر فراز خانه‌های کوچک شهر و مسیر طلایی کشف",
      width: 1536,
      height: 1024,
    },
  },
  {
    label: "ساختن پلن در پنج قدم",
    eyebrow: "از ایده تا پلن",
    title: (
      <>
        پنج قدم تا یه{" "}
        <span className="lp-mark">پلن</span>
        <br />
        آماده‌ی دعوت
      </>
    ),
    sub: "چه تجربه‌ای، چه زمانی، کجا، با کی و با چه هزینه‌ای؟ گام‌به‌گام بساز؛ پیش‌نویست هر لحظه ذخیره می‌ماند و بعداً ادامه‌اش می‌دهی.",
    ctas: [{ label: "یه پلن بساز", path: "/plans/new" }],
    art: {
      src: "/brand/hero/03-five-steps-1536.webp",
      alt: "تصویرسازی ساختن یک پلن: سرهم‌کردن تکه‌های مسیر، زمان و جمع روی میز کار",
      width: 1536,
      height: 1024,
    },
  },
  {
    label: "دعوت و دور هم بودن",
    eyebrow: "دعوت و هماهنگی",
    title: (
      <>
        دور هم بودن، از یه{" "}
        <span className="lp-mark">کارت دعوت</span>
        <br />
        شروع می‌شه
      </>
    ),
    sub: "کارت دعوت پلنت را برای دوستت بفرست؛ پیش‌نمایش، اطلاعات عمومی را نشان می‌دهد و جزئیات خصوصی با ورود امن باز می‌شود.",
    ctas: [{ label: "برای این قرار دعوت شو", path: "/auth" }],
    art: {
      src: "/brand/hero/04-invitation-1536.webp",
      alt: "تصویرسازی دعوت: کارت دعوت به‌همراه نقشه‌ی کوچک محل قرار، آماده‌ی فرستادن برای دوستان",
      width: 1536,
      height: 1024,
    },
  },
  {
    label: "آدم‌های هم‌علاقه و مجله",
    eyebrow: "گروه‌ها و مجله",
    title: (
      <>
        رفیق‌های هم‌مسیر،
        <br />
        ایده‌های <span className="lp-mark">تازه</span>
      </>
    ),
    sub: "با آدم‌های هم‌علاقه یک گروه بساز یا از مجله ایده بردار. اتصال اجتماعی همیشه اختیاری و با رضایت دوطرفه است.",
    ctas: [
      { label: "دیدن گروه‌ها", path: "/groups" },
      { label: "مجله را ببین", path: "/magazine", ghost: true },
    ],
    art: {
      src: "/brand/hero/05-same-path-1536.webp",
      alt: "تصویرسازی جمعی از آدم‌های هم‌علاقه که دور یک میز، برای یک پلن مشترک هماهنگ می‌شوند",
      width: 1536,
      height: 1024,
    },
  },
];

function ChevronPrev() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* drawn for LTR (points left); CSS flips it in RTL */}
      <path d="M15 6l-6 6 6 6" />
    </svg>
  );
}

function ChevronNext() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* drawn for LTR (points right); CSS flips it in RTL */}
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

function PauseGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <rect x="6.5" y="5" width="3.6" height="14" rx="1.2" fill="currentColor" />
      <rect x="13.9" y="5" width="3.6" height="14" rx="1.2" fill="currentColor" />
    </svg>
  );
}

function PlayGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path d="M8.5 5.6c0-.9 1-1.5 1.8-1L18 10c.8.5.8 1.6 0 2.1l-7.7 4.9c-.8.5-1.8-.1-1.8-1V5.6z" fill="currentColor" />
    </svg>
  );
}

export function HeroCarousel() {
  const trackRef = useRef<HTMLDivElement | null>(null);

  // Scroll-linked hero depth (GSAP ScrollTrigger, driven by the shared Lenis
  // instance). As the hero scrolls out, the copy drifts up a touch slower than
  // the page and the art drifts down — a gentle parallax that makes the scroll
  // feel layered and smooth. Scrubbed (not one-shot) so it tracks the finger.
  // Skipped entirely under prefers-reduced-motion (the hook returns early).
  const heroRef = useGsap<HTMLElement>(({ gsap, ScrollTrigger, el }) => {
    // Every slide has its own copy + art; animate them all together.
    const copies = el.querySelectorAll<HTMLElement>(".lp-hero__copy");
    const arts = el.querySelectorAll<HTMLElement>(".lp-hero__art");
    const paper = el.querySelector<HTMLElement>(".lp-hero__paper");

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: el,
        start: "top top",
        end: "bottom top",
        scrub: 0.6,
      },
    });
    if (copies.length) tl.to(copies, { yPercent: -8, opacity: 0.72, ease: "none" }, 0);
    if (arts.length) tl.to(arts, { yPercent: 12, ease: "none" }, 0);
    if (paper) tl.to(paper, { yPercent: 6, ease: "none" }, 0);

    // Recalculate once fonts/images settle so the scrub range is exact.
    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener("load", refresh, { once: true });
    return () => window.removeEventListener("load", refresh);
  }, []);
  const indexRef = useRef(0);
  const animRef = useRef<number | null>(null);
  const settleRef = useRef<number | null>(null);
  const touchingRef = useRef(false);
  const drag = useRef({ down: false, startX: 0, startScroll: 0, moved: 0, suppressUntil: 0 });

  const [active, setActive] = useState(0);
  // Auto-rotation is OFF by default (Delivery-V2 §4.1) — the user opts in
  // with the play button. Only the active slide is ever in the tab order.
  const [paused, setPaused] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [dragging, setDragging] = useState(false);

  const last = SLIDES.length - 1;

  const isRtl = useCallback(() => {
    const el = trackRef.current;
    return el ? getComputedStyle(el).direction === "rtl" : true;
  }, []);

  const stopAnim = useCallback(() => {
    if (animRef.current !== null) {
      cancelAnimationFrame(animRef.current);
      animRef.current = null;
    }
  }, []);

  // Move to a slide. The animation is our own rAF tween: native smooth
  // scrolling is impossible under `scroll-snap-type` (mandatory clamps
  // intermediate positions back) AND unreliable in backgrounded tabs, while
  // a tween stays interruptible — grab it mid-flight and it belongs to you.
  const goTo = useCallback(
    (raw: number, animate = true) => {
      const el = trackRef.current;
      if (!el) return;
      let i = Math.min(last, Math.max(0, raw));
      if (raw > last) i = 0; // wrap — the loop is a ring
      if (raw < 0) i = last;
      const w = el.clientWidth || 1;
      const to = (isRtl() ? -1 : 1) * i * w;
      const from = el.scrollLeft;

      indexRef.current = i;
      setActive(i);
      stopAnim();

      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!animate || reduced || Math.abs(to - from) < 2) {
        el.scrollLeft = to;
        return;
      }

      const t0 = performance.now();
      const dur = Math.min(560, 240 + (Math.abs(to - from) / Math.max(w, 1)) * 280);
      const step = (now: number) => {
        const p = Math.min(1, (now - t0) / dur);
        const eased = 1 - Math.pow(1 - p, 3); // cubic ease-out
        el.scrollLeft = from + (to - from) * eased;
        if (p < 1) {
          animRef.current = requestAnimationFrame(step);
        } else {
          animRef.current = null;
          el.scrollLeft = to;
        }
      };
      animRef.current = requestAnimationFrame(step);
    },
    [isRtl, last, stopAnim],
  );

  // Sync `active` with any scroll the browser does on its own (native swipe,
  // snap correction), and finish ragged pan releases with a settle-snap:
  // once the track is idle and no finger holds it, land exactly on a slide.
  // Works everywhere — no dependency on `scrollend` (absent in Safari).
  const onScroll = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const w = el.clientWidth || 1;
    const i = Math.min(last, Math.max(0, Math.round(Math.abs(el.scrollLeft) / w)));
    if (i !== indexRef.current) {
      indexRef.current = i;
      setActive(i);
    }
    if (settleRef.current !== null) window.clearTimeout(settleRef.current);
    settleRef.current = window.setTimeout(() => {
      settleRef.current = null;
      if (touchingRef.current || drag.current.down) return;
      const target = (isRtl() ? -1 : 1) * indexRef.current * w;
      if (Math.abs(el.scrollLeft - target) > 2) el.scrollLeft = target;
    }, 350);
  }, [isRtl, last]);

  // Auto-rotation: stops while the pointer or focus is inside the hero, while
  // the tab is hidden, while the user paused it, and never runs at all under
  // prefers-reduced-motion.
  useEffect(() => {
    if (paused || hovered) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      if (document.hidden || drag.current.down) return;
      goTo(indexRef.current + 1);
    }, AUTO_MS);
    return () => window.clearInterval(id);
  }, [paused, hovered, goTo]);

  // Keep the current slide centered after a resize or orientation change.
  useEffect(() => {
    const onResize = () => goTo(indexRef.current, false);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [goTo]);

  // Track whether a finger is down at all — native touch pans cancel pointer
  // capture, so the settle-snap must not fire while a finger holds the track.
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const down = () => {
      touchingRef.current = true;
    };
    const up = () => {
      touchingRef.current = false;
    };
    el.addEventListener("touchstart", down, { passive: true });
    el.addEventListener("touchend", up, { passive: true });
    el.addEventListener("touchcancel", up, { passive: true });
    return () => {
      el.removeEventListener("touchstart", down);
      el.removeEventListener("touchend", up);
      el.removeEventListener("touchcancel", up);
      if (settleRef.current !== null) window.clearTimeout(settleRef.current);
      stopAnim();
    };
  }, [stopAnim]);

  // Keyboard: RTL-aware arrows + Home/End. Only when the track itself has
  // focus — arrow keys inside a focused CTA link must keep their meaning.
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    const rtl = isRtl();
    const nextKey = rtl ? "ArrowLeft" : "ArrowRight";
    const prevKey = rtl ? "ArrowRight" : "ArrowLeft";
    if (e.key === nextKey) {
      e.preventDefault();
      goTo(indexRef.current + 1);
    } else if (e.key === prevKey) {
      e.preventDefault();
      goTo(indexRef.current - 1);
    } else if (e.key === "Home") {
      e.preventDefault();
      goTo(0);
    } else if (e.key === "End") {
      e.preventDefault();
      goTo(last);
    }
  };

  // Pointer-drag (mouse). Touch is left to native panning + scroll-snap
  // (touch-action: pan-x), which gives the same gesture with native feel.
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = trackRef.current;
    if (!el) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    stopAnim(); // the gesture takes over from any running tween
    drag.current = {
      down: true,
      startX: e.clientX,
      startScroll: el.scrollLeft,
      moved: 0,
      suppressUntil: drag.current.suppressUntil,
    };
    if (e.pointerType === "mouse") {
      el.setPointerCapture(e.pointerId);
    }
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = trackRef.current;
    if (!el || !drag.current.down) return;
    const dx = e.clientX - drag.current.startX;
    drag.current.moved = Math.max(drag.current.moved, Math.abs(dx));
    if (Math.abs(dx) > 6) setDragging(true);
    if (e.pointerType === "mouse") {
      // Content follows the cursor in both directions: scrollLeft ⇓ dx.
      el.scrollLeft = drag.current.startScroll - dx;
    }
  };

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>, snap: boolean) => {
    const el = trackRef.current;
    if (!el || !drag.current.down) return;
    drag.current.down = false;
    if (drag.current.moved > 8) drag.current.suppressUntil = performance.now() + 400;
    if (snap) {
      const w = el.clientWidth || 1;
      const i = Math.min(last, Math.max(0, Math.round(Math.abs(el.scrollLeft) / w)));
      goTo(i);
    }
    setDragging(false);
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
  };

  // A drag that ends on a link must not click it.
  const onClickCapture = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (drag.current.moved > 8 || performance.now() < drag.current.suppressUntil) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  return (
    <section
      ref={heroRef}
      className="lp-hero lp-carousel"
      role="region"
      aria-roledescription="carousel"
      aria-label="معرفی پلن‌چیه؟"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setHovered(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHovered(false);
      }}
    >
      {/* The page keeps exactly one h1 regardless of which slide is active. */}
      <h1 className="sr-only">پلن‌چیه؟ — یه فکر کوچیک، یه پلن واقعی</h1>

      <div className="lp-hero__paper" aria-hidden="true" />

      <div
        ref={trackRef}
        className={`lp-carousel__track${dragging ? " lp-carousel__track--dragging" : ""}`}
        tabIndex={0}
        aria-label="اسلایدهای معرفی؛ حرکت با کلیدهای جهت‌نما، خانه و پایان"
        onScroll={onScroll}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => endDrag(e, true)}
        onPointerCancel={(e) => endDrag(e, false)}
        onClickCapture={onClickCapture}
      >
        {SLIDES.map((s, i) => {
          const current = active === i;
          return (
            <div
              key={s.label}
              className="lp-carousel__slide"
              role="group"
              aria-roledescription="slide"
              aria-label={`${FA[i]} از ${FA[last]}`}
              aria-hidden={!current}
              inert={!current}
            >
              <div className="container lp-hero__inner">
                <div className="lp-hero__copy">
                  <Reveal as="span" className="lp-eyebrow">
                    {s.eyebrow}
                  </Reveal>
                  <Reveal as="h2" className="lp-hero__title" delay={60}>
                    {s.title}
                  </Reveal>
                  <Reveal as="p" className="lp-hero__sub" delay={120}>
                    {s.sub}
                  </Reveal>
                  <Reveal className="lp-cta-row lp-hero__cta" delay={180}>
                    {s.ctas.map((c) => (
                      <AppLink
                        key={c.label}
                        path={c.path}
                        className={`btn btn--lg${c.ghost ? " btn--ghost" : ""}`}
                        showExternalHint={false}
                      >
                        {c.label}
                      </AppLink>
                    ))}
                  </Reveal>
                </div>

                <HeroArt
                  src={s.art.src}
                  alt={s.art.alt}
                  width={s.art.width}
                  height={s.art.height}
                  priority={i === 0}
                />

                {s.note ? (
                  <Reveal as="div" className="lp-hero__features" delay={240}>
                    <ul className="lp-features" aria-label="پنج ویژگی پلن‌چیه">
                      {HERO_FEATURES.map((f) => (
                        <li key={f.id} className="lp-feature">
                          <img
                            className="lp-feature__art"
                            src={f.image}
                            alt=""
                            aria-hidden="true"
                            width={48}
                            height={48}
                            loading="lazy"
                            decoding="async"
                          />
                          <span className="lp-feature__title">{f.title}</span>
                          <span className="lp-feature__desc">{f.description}</span>
                        </li>
                      ))}
                    </ul>
                  </Reveal>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      <div className="container lp-carousel__controls">
        <button
          type="button"
          className="lp-carousel__btn lp-carousel__btn--prev"
          aria-label="اسلاید قبلی"
          onClick={() => goTo(indexRef.current - 1)}
        >
          <ChevronPrev />
        </button>

        <div className="lp-carousel__picker" role="group" aria-label="انتخاب اسلاید">
          {SLIDES.map((s, i) => (
            <button
              key={s.label}
              type="button"
              className={`lp-carousel__dot${active === i ? " is-active" : ""}`}
              aria-label={`رفتن به اسلاید ${FA[i]}: ${s.label}`}
              aria-current={active === i ? "true" : undefined}
              onClick={() => goTo(i)}
            >
              <span aria-hidden="true">{FA[i]}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          className="lp-carousel__btn lp-carousel__btn--pause"
          aria-pressed={paused}
          aria-label={paused ? "شروع چرخش خودکار اسلایدها" : "توقف چرخش خودکار اسلایدها"}
          onClick={() => setPaused((p) => !p)}
        >
          {paused ? <PlayGlyph /> : <PauseGlyph />}
        </button>

        <button
          type="button"
          className="lp-carousel__btn lp-carousel__btn--next"
          aria-label="اسلاید بعدی"
          onClick={() => goTo(indexRef.current + 1)}
        >
          <ChevronNext />
        </button>
      </div>

      <div className="lp-hero__scroll" aria-hidden="true">
        <span className="lp-hero__scroll-line" />
        <span>اسکرول کن</span>
      </div>
    </section>
  );
}