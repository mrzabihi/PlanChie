import Image from "next/image";
import { Reveal } from "@/components/motion/reveal";
import { AppLink } from "@/components/layout/app-link";
import { WORLDS } from "@/lib/worlds";
import { HeroArt } from "@/components/landing/hero-art";
import { Spark, WorldGlyph } from "@/components/landing/art";
import { Journey, Scene, ScrollRail } from "@/components/landing/scroll";

export const metadata = {
  title: "پلن چیه؟ — از یه فکر کوچیک، یه پلن واقعی",
  description:
    "تجربه‌های تازه را کشف کن، با آدم‌های هم‌علاقه هماهنگ شو و از یک ایده‌ی ساده یک دورهمی واقعی بساز.",
};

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
    q: "چه نوع تجربه‌هایی می‌شود ساخت؟",
    a: "حضوری، آنلاین یا ترکیبی؛ رایگان یا پولی؛ عمومی، خصوصی یا فقط دعوتی — با ظرفیت مشخص و شفاف.",
  },
  {
    q: "حریم خصوصی‌ام چطور حفظ می‌شود؟",
    a: "به‌صورت پیش‌فرض هیچ فید عمومی، دنبال‌کننده یا نمایش عمومی حضور وجود ندارد. پلن‌های خصوصی هرگز در جست‌وجو ظاهر نمی‌شوند.",
  },
];

const TRUST = [
  { t: "بدون داده‌ی ساختگی", d: "هر داده‌ی حساس منبع و زمان بررسی دارد." },
  { t: "حریم خصوصی پیش‌فرض", d: "بدون فید عمومی، دنبال‌کننده یا نمایش حضور." },
  { t: "پیشنهاد قابل توضیح", d: "هوش مصنوعی هرگز محدودیت سخت را نقض نمی‌کند." },
  { t: "دسترس‌پذیر و سبک", d: "راست‌به‌چپ، WCAG 2.2 AA و مناسب شبکه‌ی ضعیف." },
];

export default function HomePage() {
  return (
    <div className="lp">
      <ScrollRail />

      {/* ═══════════ HERO ═══════════ */}
      <section className="lp-hero" aria-labelledby="hero-title">
        <div className="lp-hero__bg" aria-hidden="true" />
        <div className="lp-hero__glow" aria-hidden="true" />
        <div className="lp-hero__glow lp-hero__glow--2" aria-hidden="true" />

        <div className="container lp-hero__inner">
          <div className="lp-hero__copy">
            <Reveal as="span" className="lp-eyebrow">
              کشف تجربه · ساختن پلن · دور هم بودن
            </Reveal>
            <Reveal as="h1" id="hero-title" className="lp-hero__title" delay={60}>
              یه فکر کوچیک،
              <br />
              یه <em>پلن واقعی</em>
            </Reveal>
            <Reveal as="p" className="lp-hero__sub" delay={120}>
              تجربه‌های تازه را کشف کن، با آدم‌های هم‌علاقه هماهنگ شو و از یک ایده‌ی ساده یک
              دورهمی واقعی بساز.
            </Reveal>
            <Reveal className="lp-cta-row lp-hero__cta" delay={180}>
              <AppLink path="/discover" className="btn btn--lg" showExternalHint={false}>
                پلن‌ها رو ببین!
              </AppLink>
              <AppLink path="/plans/new" className="btn btn--lg btn--ghost" showExternalHint={false}>
                یه پلن بساز!
              </AppLink>
            </Reveal>
            <Reveal as="p" className="lp-hero__note" delay={240}>
              <span>بدون ثبت‌نام بگرد</span>
              <span>فارسی و راست‌به‌چپ</span>
              <span>روی موبایل و دسکتاپ</span>
            </Reveal>
          </div>

          <HeroArt />
        </div>

        <div className="lp-hero__scroll" aria-hidden="true">
          <span className="lp-hero__scroll-line" />
          <span>اسکرول کن</span>
        </div>
      </section>

      {/* ═══════════ JOURNEY — pinned camera: idea → plan → people ═══════════ */}
      <Journey id="journey" labelledBy="journey-title">
        <div className="lp-journey__sticky">
          <h2 id="journey-title" className="sr-only">
            مسیر یک ایده تا یک پلن واقعی
          </h2>
          <div className="lp-journey__stage">
            <svg
              className="lp-journey__path"
              viewBox="0 0 900 620"
              fill="none"
              aria-hidden="true"
              preserveAspectRatio="xMidYMid meet"
            >
              <path
                className="lp-path__line"
                pathLength={1}
                d="M120 540 C 260 470, 240 360, 420 330 S 640 300, 700 180 S 760 120, 800 90"
                stroke="var(--color-path)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray="1"
              />
            </svg>

            <div className="lp-journey__node lp-journey__node--1">
              <span className="lp-journey__dot">
                <Spark className="lp-journey__spark" />
              </span>
              <h3>یک ایده</h3>
              <p>همه‌چیز از یک فکر کوچک شروع می‌شود.</p>
            </div>

            <div className="lp-journey__node lp-journey__node--2">
              <span className="lp-journey__dot">
                <WorldGlyph world="خلاقیت" />
              </span>
              <h3>یک پلن</h3>
              <p>اسم، جهان، زمان و مکان — شکل می‌گیرد.</p>
            </div>

            <div className="lp-journey__node lp-journey__node--3">
              <span className="lp-journey__dot">
                <WorldGlyph world="اجتماعی" />
              </span>
              <h3>آدم‌ها</h3>
              <p>تجربه‌ها و آدم‌های هم‌علاقه پیدا می‌شوند.</p>
            </div>
          </div>
          <p className="lp-journey__caption">مسیر با اسکرول تو جلو می‌رود</p>
        </div>
      </Journey>

      {/* ═══════════ BEAT 2 — idea → plan (Card A: clay) ═══════════ */}
      <Scene id="plan" labelledBy="plan-title">
        <div className="container lp-beat">
          <Reveal className="lp-beat__copy">
            <span className="lp-eyebrow">ایده ← پلن</span>
            <h2 id="plan-title" className="lp-title">
              ایده‌ات شکل می‌گیرد
            </h2>
            <p className="lp-lead">
              یک عنوان بده، جهان تجربه را انتخاب کن، روز و ساعت را بگذار و مشخص کن حضوری، آنلاین
              یا ترکیبی است. پلن، واحد اصلی اینجاست — نه رویداد، نه رزرو.
            </p>
            <ul className="lp-beat__points">
              <li>جهان تجربه و عنوان روشن</li>
              <li>زمان، مکان و نوع برگزاری</li>
              <li>ظرفیت و مدل قیمت شفاف</li>
            </ul>
            <AppLink path="/plans/new" className="btn" showExternalHint={false}>
              یه پلن بساز!
            </AppLink>
          </Reveal>

          <Reveal className="lp-card" delay={120}>
            <div className="lp-card__media">
              <Image
                src="/brand/scenes/clay-ticket-orbit.png"
                alt="بلیت، تقویم و پین مکان — اجزای ساختن یک پلن"
                width={1100}
                height={733}
                sizes="(max-width: 900px) 90vw, 520px"
              />
              <span className="lp-card__tag">ایده ← پلن</span>
            </div>
            <div className="lp-card__body">
              <h3>از فکر تا پلن</h3>
              <p>بلیت، تقویم و مکان — سه تکه‌ی ساده که یک ایده را به یک پلن واقعی تبدیل می‌کنند.</p>
              <div className="lp-card__meta">
                <span>حضوری</span>
                <span>آنلاین</span>
                <span>ترکیبی</span>
              </div>
            </div>
          </Reveal>
        </div>
      </Scene>

      {/* ═══════════ BEAT 3 — discover the seven worlds ═══════════ */}
      <Scene id="worlds" labelledBy="worlds-title">
        <div className="container">
          <Reveal className="lp-worlds__head">
            <span className="lp-eyebrow">کشف</span>
            <h2 id="worlds-title" className="lp-title">
              هفت جهان تجربه
            </h2>
            <p className="lp-lead">
              هر تجربه در یکی از هفت جهان جای می‌گیرد. جهان‌ها محورهای مستقل کشف‌اند، نه
              دسته‌بندی سلسله‌مراتبی.
            </p>
          </Reveal>

          <div className="lp-worlds__grid lp-stagger">
            {WORLDS.map((w, i) => (
              <Reveal key={w.id} delay={i * 50}>
                <AppLink
                  path={`/discover?world=${encodeURIComponent(w.id)}`}
                  className={`lp-world${i === 0 ? " lp-world--wide" : ""}`}
                  showExternalHint={false}
                >
                  <span className="lp-world__icon">
                    <WorldGlyph world={w.id} />
                  </span>
                  <span className="lp-world__name">{w.label}</span>
                  <span className="lp-world__blurb">{w.blurb}</span>
                </AppLink>
              </Reveal>
            ))}
          </div>
        </div>
      </Scene>

      {/* ═══════════ BEAT 4 — invite a friend (Card B: friends) ═══════════ */}
      <Scene id="invite" labelledBy="invite-title">
        <div className="container lp-beat lp-beat--flip">
          <Reveal className="lp-beat__copy">
            <span className="lp-eyebrow">دعوت</span>
            <h2 id="invite-title" className="lp-title">
              یکی را دعوت کن
            </h2>
            <p className="lp-lead">
              پلن از صفحه بیرون می‌آید و به شکل یک کارت دعوت به دست دوستت می‌رسد. پیش‌نمایش،
              اطلاعات عمومی را نشان می‌دهد و برای جزئیات خصوصی یا پیوستن، وارد می‌شوی.
            </p>
            <ul className="lp-beat__points">
              <li>کارت دعوت قابل اشتراک</li>
              <li>پیش‌نمایش عمومی، جزئیات خصوصی</li>
              <li>پیوستن با ورود امن</li>
            </ul>
            <AppLink path="/auth" className="btn btn--soft" showExternalHint={false}>
              ورود و پیوستن
            </AppLink>
          </Reveal>

          <Reveal className="lp-card" delay={120}>
            <div className="lp-card__media">
              <Image
                src="/brand/scenes/friends-outing.png"
                alt="دوستان در حال برنامه‌ریزی یک دورهمی با کاراکتر پلن چیه؟"
                width={1100}
                height={733}
                sizes="(max-width: 900px) 90vw, 520px"
              />
              <span className="lp-card__tag">دعوت</span>
            </div>
            <div className="lp-card__body">
              <h3>با هم، نه تنها</h3>
              <p>یک پلن را با آدم‌های مهم زندگی‌ات به اشتراک بگذار و دور هم جمع شوید.</p>
              <div className="lp-card__meta">
                <span>عمومی</span>
                <span>خصوصی</span>
                <span>فقط دعوتی</span>
              </div>
            </div>
          </Reveal>
        </div>
      </Scene>

      {/* ═══════════ BEAT 5 — build a group (Card C: meetup) ═══════════ */}
      <Scene id="groups" labelledBy="groups-title">
        <div className="container lp-beat">
          <Reveal className="lp-beat__copy">
            <span className="lp-eyebrow">گروه و جامعه</span>
            <h2 id="groups-title" className="lp-title">
              با هم بسازید
            </h2>
            <p className="lp-lead">
              دوستان، همکاران یا آدم‌هایی با علاقه‌ی مشترک. یک گروه بساز، تجربه‌ها را جمع کن و
              هماهنگی را ساده کن. اتصال اجتماعی همیشه اختیاری و با رضایت دوطرفه است.
            </p>
            <ul className="lp-beat__points">
              <li>گروه عمومی یا خصوصی</li>
              <li>تیم برگزارکننده با چند میزبان</li>
              <li>هماهنگی ساده با مهمان‌ها</li>
            </ul>
            <AppLink path="/groups" className="btn" showExternalHint={false}>
              دیدن گروه‌ها
            </AppLink>
          </Reveal>

          <Reveal className="lp-card" delay={120}>
            <div className="lp-card__media">
              <Image
                src="/brand/scenes/local-meetup.png"
                alt="برنامه‌ریزی یک دورهمی محلی با کاراکتر شادِ پلن چیه؟"
                width={1100}
                height={733}
                sizes="(max-width: 900px) 90vw, 520px"
              />
              <span className="lp-card__tag">گروه</span>
            </div>
            <div className="lp-card__body">
              <h3>دورهمی، ساده‌تر</h3>
              <p>گروه بساز، تجربه‌ها را جمع کن و هماهنگی را از دوش خودت بردار.</p>
              <div className="lp-card__meta">
                <span>گروه عمومی</span>
                <span>گروه خصوصی</span>
                <span>تیم برگزارکننده</span>
              </div>
            </div>
          </Reveal>
        </div>
      </Scene>

      {/* ═══════════ BEAT 6 — host + trust ═══════════ */}
      <Scene id="host" labelledBy="host-title">
        <div className="container">
          <Reveal>
            <span className="lp-eyebrow">میزبان</span>
            <h2 id="host-title" className="lp-title">
              برای میزبان فردی و تیم برگزارکننده
            </h2>
            <p className="lp-lead">
              کیفیت تجربه، اعتماد، اطلاعات میزبان، ظرفیت و نوع برنامه — همه روشن و قابل بررسی.
            </p>
          </Reveal>

          <div className="lp-host__grid">
            <Reveal className="lp-host-card">
              <h3>میزبان فردی</h3>
              <p>یک تجربه‌ی کوچک و صمیمی بساز و آدم‌های اطرافت را دور هم جمع کن.</p>
              <ul>
                <li>پروفایل میزبان و سابقه‌ی تجربه‌ها</li>
                <li>ظرفیت و نوع برنامه‌ی شفاف</li>
                <li>هماهنگی ساده با مهمان‌ها</li>
              </ul>
            </Reveal>
            <Reveal className="lp-host-card" delay={90}>
              <h3>تیم و آژانس برگزارکننده</h3>
              <p>چند تجربه را با یک هویت مشترک مدیریت کن و اعتماد بساز.</p>
              <ul>
                <li>حساب تیم و چند میزبان</li>
                <li>کیفیت و اعتماد قابل مشاهده</li>
                <li>جایگاه تبلیغاتی با برچسب واضح</li>
              </ul>
            </Reveal>
          </div>

          <Reveal>
            <h2 id="trust-title" className="lp-title" style={{ marginBlockStart: "var(--space-8)" }}>
              کیفیت و اعتماد، پیش از کمیت
            </h2>
            <p className="lp-lead">چند اصل که هیچ‌وقت زیر پا گذاشته نمی‌شوند.</p>
          </Reveal>
          <div className="lp-trust__grid lp-stagger">
            {TRUST.map((item, i) => (
              <Reveal key={item.t} className="lp-trust-item" delay={i * 60}>
                <span className="lp-trust-item__mark" aria-hidden="true" />
                <h3>{item.t}</h3>
                <p>{item.d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </Scene>

      {/* ═══════════ FAQ ═══════════ */}
      <Scene id="faq" labelledBy="faq-title">
        <div className="container container--narrow">
          <Reveal>
            <span className="lp-eyebrow">پرسش‌ها</span>
            <h2 id="faq-title" className="lp-title">
              پرسش‌های پرتکرار
            </h2>
          </Reveal>
          <div className="lp-faq">
            {FAQ.map((item, i) => (
              <Reveal key={item.q} delay={i * 50}>
                <details className="lp-faq__item">
                  <summary className="lp-faq__q">{item.q}</summary>
                  <p className="lp-faq__a">{item.a}</p>
                </details>
              </Reveal>
            ))}
          </div>
        </div>
      </Scene>

      {/* ═══════════ CLOSING ═══════════ */}
      <section className="lp-closing" aria-labelledby="closing-title">
        <div className="lp-closing__glow" aria-hidden="true" />
        <div className="container">
          <Reveal className="lp-closing__inner">
            <span className="lp-eyebrow">پایان مسیر، شروع یک پلن</span>
            <h2 id="closing-title" className="lp-closing__title">
              پلن بعدی تو چیه؟
            </h2>
            <p className="lp-lead lp-closing__lead">
              یه تجربه‌ی تازه از همین‌جا شروع می‌شه — بساز، دعوت کن، بریم زندگی!
            </p>
            <div className="lp-cta-row lp-closing__cta">
              <AppLink path="/discover" className="btn btn--lg" showExternalHint={false}>
                پلن‌ها رو ببین!
              </AppLink>
              <AppLink path="/plans/new" className="btn btn--lg btn--ghost" showExternalHint={false}>
                یه پلن بساز!
              </AppLink>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
