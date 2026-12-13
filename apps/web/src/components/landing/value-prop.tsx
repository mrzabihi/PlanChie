"use client";

import { useRef } from "react";
import { Reveal } from "@/components/motion/reveal";
import { AppLink } from "@/components/layout/app-link";

/**
 * Value proposition section — «چرا پلن‌چیه؟» / «یه دنیا تجربه، به وقت تو».
 *
 * Layout: mobile-first single column (image → copy → four cards → CTA), then a
 * balanced two-column split on desktop (copy + cards on the reading side, the
 * planet-gathering illustration on the other). The illustration is a static
 * `object-fit: contain` image — never stretched, never cropped, no motion.
 *
 * The only effect is a very soft light that follows the pointer *within this
 * section's bounds* (a CSS custom property updated from a pointer handler).
 * It is disabled on touch devices and under `prefers-reduced-motion`, and it
 * never touches the text or the cards — only the section background.
 *
 * The four feature cards are static content (not buttons): the brief keeps the
 * exact copy and asks for no card motion, so they carry no interaction state.
 */

const FEATURES: { title: string; text: string; icon: React.ReactNode }[] = [
  {
    title: "هر وقت که بخوای",
    text: "همین الان یا برای روزی که منتظرشی",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
    ),
  },
  {
    title: "هر کجای دنیا که باشی",
    text: "از یک کافه نزدیک تا دورهمی آنلاین با آدم‌هایی در آن‌سوی دنیا",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 21c-3.5-3.6-5.2-6.6-5.2-9.2a5.2 5.2 0 1 1 10.4 0c0 2.6-1.7 5.6-5.2 9.2z" />
        <circle cx="12" cy="11.6" r="1.8" />
      </svg>
    ),
  },
  {
    title: "با آدم‌هایی که دوست داری",
    text: "تنهایی، با دوستات یا با هم‌علاقه‌هایی که هنوز نمی‌شناسی",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="8.5" cy="8" r="3.2" />
        <circle cx="16" cy="9.5" r="2.6" />
        <path d="M3.5 19c.6-3 2.6-4.6 5-4.6s4.4 1.6 5 4.6M14 18.6c.4-2 1.6-3.2 3.4-3.2 1.5 0 2.7.9 3.3 2.6" />
      </svg>
    ),
  },
  {
    title: "با هر بودجه‌ای",
    text: "از تجربه‌های رایگان تا برنامه‌هایی با هزینه مشترک",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="6" width="18" height="12" rx="2.5" />
        <circle cx="12" cy="12" r="2.6" />
        <path d="M6.5 9.5v.01M17.5 14.5v.01" />
      </svg>
    ),
  },
];

export function ValueProp() {
  const sectionRef = useRef<HTMLElement>(null);

  // Pointer-following light — only on fine pointers, never under reduced motion.
  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse") return;
    const el = sectionRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--lp-light-x", `${e.clientX - r.left}px`);
    el.style.setProperty("--lp-light-y", `${e.clientY - r.top}px`);
  };

  return (
    <section
      ref={sectionRef}
      className="lp-value"
      aria-labelledby="lp-value-title"
      onPointerMove={onPointerMove}
    >
      <span className="lp-value__light" aria-hidden="true" />

      <div className="lp-value__grid">
        <div className="lp-value__copy">
          <Reveal>
            <span className="lp-eyebrow">چرا پلن‌چیه؟</span>
            <h2 id="lp-value-title" className="lp-title">
              یه دنیا تجربه، به وقت تو
            </h2>
            <p className="lp-lead">
              گاهی برای ساختن یک خاطره، فقط به یک ایده، چند همراه و کمی وقت نیاز داری
            </p>
          </Reveal>

          <div className="lp-value__features">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} delay={i * 70}>
                <div className="lp-value__feature">
                  <span className="lp-value__feature-icon">{f.icon}</span>
                  <span className="lp-value__feature-body">
                    <strong>{f.title}</strong>
                    <span>{f.text}</span>
                  </span>
                </div>
              </Reveal>
            ))}
          </div>

          <Reveal delay={280}>
            <AppLink path="/discover" className="btn lp-value__cta">
              ببین چه پلنی بهت میاد
            </AppLink>
          </Reveal>
        </div>

        <Reveal className="lp-value__scene" delay={140}>
          <img
            className="lp-value__image"
            src="/brand/no3/earth-03-planet-gathering.webp"
            alt="تصویرسازی از آدم‌هایی که دور یک کرهٔ زمین جمع شده‌اند"
            width={900}
            height={900}
            loading="lazy"
            decoding="async"
          />
        </Reveal>
      </div>
    </section>
  );
}
