import Link from "next/link";
import Image from "next/image";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loginHref } from "@/lib/config/redirect";
import { WORLDS } from "@/lib/worlds";
import { PUBLIC_SAMPLE_PLANS, DELIVERY_LABEL } from "@/lib/sample-plans";
import { IconArrowLeft, IconPlus, IconSparkle } from "@/components/ui/icons";

export const metadata = { title: "خانه" };

/** Transparent clay plates, paired with the sample experiences. */
const EXP_ART = [
  "/brand/illustrations/supper-club.webp",
  "/brand/illustrations/rooftop-cinema.webp",
  "/brand/illustrations/ceramic-workshop.webp",
] as const;

/**
 * App home (`app.planchie.com/home`) — the front door after login.
 *
 * Editorial composition, not a card grid: an asymmetric hero with a floating
 * clay plate, a horizontal worlds rail, and one feature experience with two
 * supporting ones. Guests can browse; personalised actions prompt a login.
 */
export default async function AppHomePage() {
  const user = await getCurrentUser();
  const showcase = PUBLIC_SAMPLE_PLANS.slice(0, 3);

  return (
    <div className="container">
      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <section className="app-hero2" aria-labelledby="home-title">
        <div className="app-hero2__copy">
          <span className="eyebrow">{user ? "خوش برگشتی" : "پلن چیه؟"}</span>
          <h1 id="home-title" className="app-hero2__title">
            {user ? (
              <>
                امروز چه <em>پلنی</em> بسازیم؟
              </>
            ) : (
              <>
                از یه فکر کوچیک، یه <em>پلن واقعی</em>
              </>
            )}
          </h1>
          <p className="app-hero2__lead">
            {user
              ? "تجربه‌ها را کشف کن، با آدم‌های هم‌علاقه هماهنگ شو و پلن بعدی‌ات را بساز."
              : "بدون ثبت‌نام بگرد. برای ساختن پلن یا مدیریت حساب وارد شو."}
          </p>
          <div className="app-hero2__actions">
            {user ? (
              <>
                <Link href="/plans/new" className="btn">
                  <IconPlus size={18} />
                  <span>ساخت پلن</span>
                </Link>
                <Link href="/discover" className="btn btn--soft">
                  کشف تجربه‌ها
                </Link>
              </>
            ) : (
              <>
                <Link href={loginHref("/home")} className="btn">
                  ورود / ثبت‌نام
                </Link>
                <Link href="/discover" className="btn btn--soft">
                  اول بگردم
                </Link>
              </>
            )}
          </div>
        </div>

        <div className="app-hero2__art">
          <Image
            src="/brand/story/hero-idea-to-real-plan.png"
            alt="از یک ایده تا یک پلن واقعی و دور هم جمع شدن"
            width={1774}
            height={887}
            priority
            sizes="(max-width: 860px) 90vw, 520px"
          />
        </div>
      </section>

      {/* ── Worlds rail ──────────────────────────────────────────────── */}
      <section aria-labelledby="worlds-title">
        <div className="sec-head">
          <div>
            <h2 id="worlds-title" className="sec-head__title">
              هفت جهان تجربه
            </h2>
            <p className="sec-head__lead">یک جهان را انتخاب کن و تجربه‌هایش را ببین.</p>
          </div>
          <Link href="/discover" className="sec-head__link">
            همه‌ی تجربه‌ها
          </Link>
        </div>

        <div className="worlds-rail2">
          {WORLDS.map((w) => (
            <Link
              key={w.id}
              href={`/discover?world=${encodeURIComponent(w.id)}`}
              className="world-tile"
            >
              <span className="world-tile__art">
                <Image
                  src={w.art}
                  alt={`تصویرسازی جهان ${w.label}`}
                  width={1024}
                  height={768}
                  sizes="(max-width: 640px) 60vw, 240px"
                />
              </span>
              <span className="world-tile__body">
                <span className="world-tile__name">{w.label}</span>
                <span className="world-tile__blurb">{w.blurb}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* ── Experiences ──────────────────────────────────────────────── */}
      <section aria-labelledby="exp-title">
        <div className="sec-head">
          <div>
            <h2 id="exp-title" className="sec-head__title">
              تجربه‌های پیشنهادی
            </h2>
            <p className="sec-head__lead">چند نمونه برای شروع.</p>
          </div>
          <Link href="/discover" className="sec-head__link">
            <span>کشف بیشتر</span>
          </Link>
        </div>

        <p className="sample-note2" role="note">
          این‌ها نمونه‌ی «نوع تجربه»اند، نه تجربه‌ی واقعی.
        </p>

        <div className="exp-list">
          {showcase.map((p, i) => (
            <Link
              key={p.id}
              href={`/plans/${p.id}`}
              className={`exp-row${i % 2 === 1 ? " exp-row--flip" : ""}`}
            >
              <span className="exp-row__art">
                <Image
                  src={EXP_ART[i % EXP_ART.length] ?? EXP_ART[0]}
                  alt=""
                  width={1536}
                  height={1024}
                  sizes="(max-width: 760px) 88vw, 420px"
                />
              </span>
              <span className="exp-row__body">
                <span className="exp-row__world">{p.world}</span>
                <h3 className="exp-row__title">{p.title}</h3>
                <p className="exp-row__summary">{p.summary}</p>
                <span className="exp-row__meta">
                  <span>{p.priceLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{p.capacityLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{DELIVERY_LABEL[p.deliveryMode]}</span>
                </span>
                <span className="exp-row__cta">
                  <span>دیدن پلن</span>
                  <IconArrowLeft size={16} />
                </span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* ── Closing prompt ───────────────────────────────────────────── */}
      <section className="sec-head" style={{ marginBlockStart: "var(--space-8)" }}>
        <div>
          <h2 className="sec-head__title">
            <IconSparkle size={20} /> پلن بعدی تو چیه؟
          </h2>
          <p className="sec-head__lead">
            یک ایده را شروع کن، دعوت کن و دور هم جمع شوید.
          </p>
        </div>
        <Link href={user ? "/plans/new" : loginHref("/plans/new")} className="btn">
          <IconPlus size={18} />
          <span>یه پلن بساز</span>
        </Link>
      </section>
    </div>
  );
}
