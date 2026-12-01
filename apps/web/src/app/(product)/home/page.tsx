import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loginHref } from "@/lib/config/redirect";
import { WORLDS } from "@/lib/worlds";
import { PUBLIC_SAMPLE_PLANS, DELIVERY_LABEL } from "@/lib/sample-plans";
import { WorldIcon } from "@/components/ui/world-icon";

export const metadata = { title: "خانه" };

/**
 * App home / dashboard (`app.planchie.com/home`).
 *
 * The entry point after login. Guests can still browse (discovery is public),
 * but the personalised actions prompt a login. This is the app's "front door",
 * distinct from the marketing landing at `planchie.com`.
 */
export default async function AppHomePage() {
  const user = await getCurrentUser();

  return (
    <div className="container section">
      <header className="app-hero glass glass--2 glass-edge">
        <span className="eyebrow">خانه</span>
        <h1 className="app-hero__title">
          {user ? "خوش برگشتی" : "به پلن چیه؟ خوش آمدی"}
        </h1>
        <p className="lead">
          {user
            ? "از اینجا می‌توانی تجربه‌ها را کشف کنی، پلن بسازی یا گروه‌هایت را ببینی."
            : "بدون ثبت‌نام بگرد. برای ساختن پلن یا مدیریت حساب وارد شو."}
        </p>

        {!user ? (
          <div className="app-hero__actions">
            <Link href={loginHref("/home")} className="btn">
              ورود / ثبت‌نام
            </Link>
            <Link href="/discover" className="btn btn--soft">
              اول بگردم
            </Link>
          </div>
        ) : (
          <div className="app-hero__actions">
            <Link href="/plans/new" className="btn">
              ساخت پلن
            </Link>
            <Link href="/plans" className="btn btn--soft">
              پلن‌های من
            </Link>
            <Link href="/profile" className="btn btn--ghost">
              پروفایل
            </Link>
          </div>
        )}
      </header>

      <section className="section-head" style={{ marginBlockStart: "var(--space-7)" }}>
        <h2>جهان‌ها</h2>
        <p className="prose">یک جهان را انتخاب کن و تجربه‌هایش را ببین.</p>
      </section>
      <div className="worlds-grid stagger">
        {WORLDS.map((w, i) => (
          <div key={w.id} className="world-card card card--glass card--interactive" style={{ ["--i" as string]: i }}>
            <Link href={`/discover?world=${encodeURIComponent(w.id)}`} className="world-card__link">
              <span className="world-card__icon" aria-hidden="true">
                <WorldIcon world={w.id} size={26} />
              </span>
              <span className="world-card__label">{w.label}</span>
              <span className="world-card__blurb subtle">{w.blurb}</span>
            </Link>
          </div>
        ))}
      </div>

      <section className="section-head" style={{ marginBlockStart: "var(--space-7)" }}>
        <h2>تجربه‌های پیشنهادی</h2>
        <p className="prose">چند نمونه برای شروع.</p>
      </section>
      <div className="sample-banner" role="note">
        <span className="badge badge--info">نمونه</span>
        <span className="subtle">این کارت‌ها داده‌ی نمایشی‌اند، نه تجربه‌ی واقعی.</span>
      </div>
      <div className="plans-grid stagger">
        {PUBLIC_SAMPLE_PLANS.slice(0, 4).map((p, i) => (
          <div key={p.id} className="plan-card card card--glass card--interactive" style={{ ["--i" as string]: i }}>
            <div className="plan-card__top">
              <span className="badge badge--gold">{p.world}</span>
              <span className="badge">{DELIVERY_LABEL[p.deliveryMode]}</span>
            </div>
            <h3 className="plan-card__title">
              <Link href={`/plans/${p.id}`}>{p.title}</Link>
            </h3>
            <p className="plan-card__summary muted">{p.summary}</p>
            <div className="plan-card__meta">
              <span className="subtle">{p.priceLabel}</span>
              <span className="subtle">·</span>
              <span className="subtle">{p.capacityLabel}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
