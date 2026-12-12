"use client";

import { useState } from "react";
import { Reveal } from "@/components/motion/reveal";
import { AppLink } from "@/components/layout/app-link";
import { ValueScene, type ValueFeature } from "./value-scene";

/**
 * Value proposition section — «یه دنیا تجربه، به وقت تو».
 *
 * Replaces the old four-column trust grid (that content moved to the host
 * section's trust block). Right side: eyebrow, heading, description, four
 * interactive features in a 2×2 grid, CTA. Left side: the interactive world
 * scene that reacts to the active feature.
 *
 * Feature activation: hover/focus on desktop, tap on mobile (buttons with
 * aria-pressed). Keyboard: features are real buttons, Tab + Enter/Space work
 * natively. The scene is decorative (aria-hidden) — it never carries
 * information the text doesn't already state.
 */

const FEATURES: {
  id: ValueFeature;
  title: string;
  text: string;
  icon: React.ReactNode;
}[] = [
  {
    id: "time",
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
    id: "place",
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
    id: "people",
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
    id: "budget",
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
  const [active, setActive] = useState<ValueFeature | null>(null);

  return (
    <section className="lp-value" aria-labelledby="lp-value-title">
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
              <Reveal key={f.id} delay={i * 70}>
                <button
                  type="button"
                  className={`lp-value__feature${active === f.id ? " is-active" : ""}`}
                  aria-pressed={active === f.id}
                  onMouseEnter={() => setActive(f.id)}
                  onFocus={() => setActive(f.id)}
                  onClick={() => setActive((cur) => (cur === f.id ? null : f.id))}
                  onBlur={() => setActive(null)}
                >
                  <span className="lp-value__feature-icon">{f.icon}</span>
                  <span className="lp-value__feature-body">
                    <strong>{f.title}</strong>
                    <span>{f.text}</span>
                  </span>
                </button>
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
          <ValueScene active={active} />
        </Reveal>
      </div>
    </section>
  );
}
