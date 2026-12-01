import Image from "next/image";
import { Reveal } from "@/components/motion/reveal";
import { AppLink } from "@/components/layout/app-link";
import { WORLDS } from "@/lib/worlds";
import { PUBLIC_SAMPLE_PLANS, DELIVERY_LABEL } from "@/lib/sample-plans";

const HOW_STEPS = [
  {
    n: "۱",
    title: "کشف کن",
    body: "بین هفت جهان تجربه بگرد — از آرامش تا شبانه. بدون ثبت‌نام هم می‌بینی.",
  },
  {
    n: "۲",
    title: "پلن بساز",
    body: "یک تجربه را انتخاب کن، زمان و ظرفیت را بگذار و پلن را با دیگران به اشتراک بگذار.",
  },
  {
    n: "۳",
    title: "دور هم جمع شوید",
    body: "هماهنگ کنید، تأیید بگیرید و واقعاً دور هم جمع شوید — نه فقط یک «شاید».",
  },
];

const FAQ = [
  {
    q: "برای دیدن تجربه‌ها باید ثبت‌نام کنم؟",
    a: "نه. کشف و گشتن آزاد است. فقط برای ساختن پلن، خرید یا مدیریت حساب باید وارد شوی.",
  },
  {
    q: "پلن چیه؟ با رویداد یا رزرو چه فرقی دارد؟",
    a: "واحد اصلی اینجا «پلن» است، نه رویداد یا رزرو. تجربه‌های رایگان و کم‌هزینه هم به‌اندازه‌ی پرداختی‌ها مهم‌اند.",
  },
  {
    q: "اطلاعات واقعی است؟",
    a: "در این نسخه‌ی نمایشی، کارت‌های تجربه با برچسب «نمونه» مشخص شده‌اند. ما هیچ مکان، قیمت، زمان یا نظری را از خودمان نمی‌سازیم.",
  },
  {
    q: "حریم خصوصی‌ام چطور حفظ می‌شود؟",
    a: "به‌صورت پیش‌فرض هیچ فید عمومی، دنبال‌کننده یا نمایش عمومی حضور وجود ندارد. پلن‌های خصوصی هرگز در جست‌وجو ظاهر نمی‌شوند.",
  },
];

const TRUST = [
  { icon: "✓", t: "بدون داده‌ی ساختگی", d: "هر داده‌ی حساس منبع و زمان بررسی دارد." },
  { icon: "◍", t: "حریم خصوصی پیش‌فرض", d: "بدون فید عمومی، دنبال‌کننده یا نمایش حضور." },
  { icon: "✦", t: "پیشنهاد قابل توضیح", d: "هوش مصنوعی هرگز محدودیت سخت را نقض نمی‌کند." },
  { icon: "☾", t: "دسترس‌پذیر و سبک", d: "راست‌به‌چپ، WCAG 2.2 AA و مناسب شبکه‌ی ضعیف." },
];

export default function HomePage() {
  return (
    <>
      {/* ── Hero ── */}
      <section className="hero">
        <div className="container hero__inner">
          <div className="hero__copy">
            <Reveal as="span" className="badge badge--gold hero__eyebrow">
              تهران · نسخه‌ی نمایشی
            </Reveal>
            <Reveal as="h1" className="hero__title" delay={60}>
              از یه کاری کنیم،
              <br />
              <span className="hero__title-accent">یه پلن واقعی</span>
            </Reveal>
            <Reveal as="p" className="hero__lead prose" delay={120}>
              پلن چیه؟ جایی برای کشف تجربه‌ها و ساختن پلن با هم است. از یک صبحانه‌ی آرام تا یک
              پیاده‌روی شبانه — تجربه‌ها را پیدا کن، با دوستانت هماهنگ کن و واقعاً دور هم جمع شوید.
            </Reveal>
            <Reveal className="hero__cta" delay={180}>
              <AppLink path="/discover" className="btn btn--lg" showExternalHint={false}>
                کشف تجربه‌ها
              </AppLink>
              <AppLink path="/plans/new" className="btn btn--lg btn--ghost" showExternalHint={false}>
                ساخت پلن
              </AppLink>
            </Reveal>
            <Reveal as="p" className="subtle hero__note" delay={240}>
              بدون ثبت‌نام بگرد · نصب به‌عنوان اپ · فارسی و راست‌به‌چپ
            </Reveal>
          </div>

          <Reveal className="hero__art" delay={120}>
            <div className="hero__art-card card card--glass">
              <Image
                src="/brand/chiyo-poses.png"
                alt="چییو، ماسکوت پین مکانی پلن چیه؟"
                width={420}
                height={420}
                className="hero__chiyo"
                priority
              />
            </div>
            <div className="hero__art-badge card card--elevated">
              <span className="hero__art-badge-num fa-num">۷</span>
              <span className="subtle">جهان تجربه</span>
            </div>
          </Reveal>
        </div>
        <div className="hero__path" aria-hidden="true" />
      </section>

      {/* ── Worlds ── */}
      <section className="section" id="worlds">
        <div className="container">
          <Reveal as="header" className="section-head">
            <h2>هفت جهان تجربه</h2>
            <p className="prose">
              هر تجربه در یکی از هفت جهان جای می‌گیرد. جهان‌ها محورهای مستقل کشف‌اند، نه دسته‌بندی
              سلسله‌مراتبی.
            </p>
          </Reveal>
          <div className="worlds-grid stagger">
            {WORLDS.map((w, i) => (
              <Reveal key={w.id} className="world-card card card--interactive" delay={i * 50}>
                <AppLink
                  path={`/discover?world=${encodeURIComponent(w.id)}`}
                  className="world-card__link"
                  showExternalHint={false}
                >
                  <span className="world-card__icon" aria-hidden="true">
                    {w.icon}
                  </span>
                  <span className="world-card__label">{w.label}</span>
                  <span className="world-card__blurb subtle">{w.blurb}</span>
                </AppLink>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="section section--alt" id="how">
        <div className="container">
          <Reveal as="header" className="section-head">
            <h2>چطور کار می‌کند</h2>
            <p className="prose">سه قدم ساده از یک ایده تا یک دورهمی واقعی.</p>
          </Reveal>
          <div className="steps amber-path">
            {HOW_STEPS.map((s, i) => (
              <Reveal key={s.n} className="step" delay={i * 80}>
                <span className="step__num fa-num" aria-hidden="true">
                  {s.n}
                </span>
                <div className="step__body">
                  <h3>{s.title}</h3>
                  <p className="muted">{s.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Featured (sample) ── */}
      <section className="section" id="featured">
        <div className="container">
          <Reveal as="header" className="section-head section-head--row">
            <div>
              <h2>تجربه‌های پیشنهادی</h2>
              <p className="prose">چند نمونه برای اینکه حس کنی پلن چیه؟ چطور به نظر می‌رسد.</p>
            </div>
            <AppLink path="/discover" className="btn btn--soft btn--sm" showExternalHint={false}>
              همه را ببین
            </AppLink>
          </Reveal>

          <div className="sample-banner" role="note">
            <span className="badge badge--info">نمونه</span>
            <span className="subtle">
              این کارت‌ها داده‌ی نمایشی‌اند، نه تجربه‌ی واقعی. هیچ مکان، قیمت یا زمانی از خودمان
              ساخته نشده.
            </span>
          </div>

          <div className="plans-grid stagger">
            {PUBLIC_SAMPLE_PLANS.slice(0, 6).map((p, i) => (
              <Reveal key={p.id} className="plan-card card card--interactive" delay={i * 50}>
                <div className="plan-card__top">
                  <span className="badge badge--gold">{p.world}</span>
                  <span className="badge">{DELIVERY_LABEL[p.deliveryMode]}</span>
                </div>
                <h3 className="plan-card__title">
                  <AppLink path={`/plans/${p.id}`} showExternalHint={false}>
                    {p.title}
                  </AppLink>
                </h3>
                <p className="plan-card__summary muted">{p.summary}</p>
                <div className="plan-card__meta">
                  <span className="subtle">{p.priceLabel}</span>
                  <span className="subtle">·</span>
                  <span className="subtle">{p.capacityLabel}</span>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Groups ── */}
      <section className="section section--alt" id="groups">
        <div className="container groups-cta">
          <Reveal className="groups-cta__copy">
            <h2>با گروه خودت پلن بساز</h2>
            <p className="prose">
              دوستان، همکاران یا آدم‌هایی با علاقه‌ی مشترک. یک گروه بساز، تجربه‌ها را جمع کن و
              هماهنگی را ساده کن. اتصال اجتماعی همیشه اختیاری و با رضایت دوطرفه است.
            </p>
            <AppLink path="/groups" className="btn" showExternalHint={false}>
              دیدن گروه‌ها
            </AppLink>
          </Reveal>
          <Reveal className="groups-cta__art" delay={100}>
            <Image
              src="/brand/chiyo-dark.png"
              alt="چییو در حالت شب"
              width={300}
              height={300}
              className="groups-cta__chiyo"
            />
          </Reveal>
        </div>
      </section>

      {/* ── Personalized ── */}
      <section className="section" id="personalized">
        <div className="container">
          <Reveal className="personalized card card--elevated">
            <div className="personalized__copy">
              <h2>پیشنهادهایی که دلیل دارند</h2>
              <p className="prose">
                علاقه‌هایت را انتخاب کن تا تجربه‌های نزدیک‌تر ببینی. پیشنهادها قابل توضیح‌اند و
                هرگز محدودیت‌های سخت (زمان، مکان، بودجه) را نقض نمی‌کنند.
              </p>
              <AppLink path="/profile" className="btn btn--soft" showExternalHint={false}>
                انتخاب علاقه‌ها
              </AppLink>
            </div>
            <ul className="personalized__chips">
              {WORLDS.slice(0, 5).map((w) => (
                <li key={w.id} className="chip" aria-hidden="true">
                  <span>{w.icon}</span>
                  {w.label}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      {/* ── Ad slot (clearly labeled) ── */}
      <section className="section">
        <div className="container">
          <div className="ad-slot" role="complementary" aria-label="فضای تبلیغاتی">
            <span className="ad-slot__label">تبلیغ</span>
            فضای تبلیغاتی — همیشه برچسب‌خورده و هرگز جایگزین محتوای واقعی نمی‌شود.
          </div>
        </div>
      </section>

      {/* ── Trust ── */}
      <section className="section section--alt" id="trust">
        <div className="container">
          <Reveal as="header" className="section-head">
            <h2>کیفیت و اعتماد، پیش از کمیت</h2>
            <p className="prose">چند اصل که هیچ‌وقت زیر پا گذاشته نمی‌شوند.</p>
          </Reveal>
          <div className="trust-grid">
            {TRUST.map((item, i) => (
              <Reveal key={item.t} className="trust-item card" delay={i * 60}>
                <span className="trust-item__icon" aria-hidden="true">
                  {item.icon}
                </span>
                <h3>{item.t}</h3>
                <p className="subtle">{item.d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section className="section" id="faq">
        <div className="container container--narrow">
          <Reveal as="header" className="section-head">
            <h2>پرسش‌های پرتکرار</h2>
          </Reveal>
          <div className="faq">
            {FAQ.map((item, i) => (
              <Reveal key={item.q} delay={i * 50}>
                <details className="faq__item card">
                  <summary className="faq__q">{item.q}</summary>
                  <p className="faq__a muted">{item.a}</p>
                </details>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Final CTA ── */}
      <section className="section">
        <div className="container">
          <Reveal className="final-cta card card--glass">
            <h2>آماده‌ای یه پلن واقعی بسازی؟</h2>
            <p className="prose">همین حالا بگرد یا اولین پلنت را بساز.</p>
            <div className="row" style={{ justifyContent: "center" }}>
              <AppLink path="/discover" className="btn btn--lg" showExternalHint={false}>
                کشف تجربه‌ها
              </AppLink>
              <AppLink path="/plans/new" className="btn btn--lg btn--ghost" showExternalHint={false}>
                ساخت پلن
              </AppLink>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
