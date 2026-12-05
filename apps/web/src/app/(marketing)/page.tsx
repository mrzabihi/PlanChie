import Image from "next/image";
import { Reveal } from "@/components/motion/reveal";
import { AppLink } from "@/components/layout/app-link";
import { WORLDS } from "@/lib/worlds";
import { HeroArt } from "@/components/landing/hero-art";
import { WorldGlyph, Route } from "@/components/landing/art";
import { Scene, ScrollRail } from "@/components/landing/scroll";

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

/** Sample experience types — labelled as types, never as real events. */
const SAMPLES = [
  {
    src: "/brand/illustrations/desert-stargazing.webp",
    alt: "تصویرسازی یک شب رصد ستاره در کویر",
    world: "طبیعت",
    title: "شب رصد ستاره",
    note: "نمونه‌ای از یک تجربه‌ی طبیعت‌گردی",
  },
  {
    src: "/brand/illustrations/rooftop-cinema.webp",
    alt: "تصویرسازی سینمای روباز روی پشت‌بام",
    world: "فرهنگ",
    title: "سینمای روباز",
    note: "نمونه‌ای از یک تجربه‌ی فرهنگی",
  },
  {
    src: "/brand/illustrations/ceramic-workshop.webp",
    alt: "تصویرسازی کارگاه ساخت سفال",
    world: "خلاقیت",
    title: "کارگاه سفال",
    note: "نمونه‌ای از یک تجربه‌ی خلاقانه",
  },
  {
    src: "/brand/illustrations/supper-club.webp",
    alt: "تصویرسازی یک شام دورهمی گروهی",
    world: "اجتماعی",
    title: "شام دورهمی",
    note: "نمونه‌ای از یک تجربه‌ی اجتماعی",
  },
];

export default function HomePage() {
  return (
    <div className="lp">
      <ScrollRail />

      {/* ═══════════ HERO ═══════════ */}
      <section className="lp-hero" aria-labelledby="hero-title">
        <div className="lp-hero__paper" aria-hidden="true" />

        <div className="container lp-hero__inner">
          <div className="lp-hero__copy">
            <Reveal as="span" className="lp-eyebrow">
              کشف تجربه · ساختن پلن · دور هم بودن
            </Reveal>
            <Reveal as="h1" id="hero-title" className="lp-hero__title" delay={60}>
              یه فکر کوچیک،
              <br />
              یه <span className="lp-mark">پلن واقعی</span>
            </Reveal>
            <Reveal as="p" className="lp-hero__sub" delay={120}>
              تجربه‌های تازه را کشف کن، با آدم‌های هم‌علاقه هماهنگ شو و از یک ایده‌ی ساده یک
              دورهمی واقعی بساز.
            </Reveal>
            <Reveal className="lp-cta-row lp-hero__cta" delay={180}>
              <AppLink path="/discover" className="btn btn--lg" showExternalHint={false}>
                پلن‌های تازه را کشف کن
              </AppLink>
              <AppLink path="/plans/new" className="btn btn--lg btn--ghost" showExternalHint={false}>
                یه پلن بساز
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

      <Route />

      {/* ═══════════ STORY — the whole arc in one wide clay plate ═══════════ */}
      <Scene id="story" labelledBy="story-title" className="lp-story-scene">
        <div className="container lp-story">
          <Reveal className="lp-story__art">
            <Image
              src="/brand/story/idea-takes-shape.png"
              alt="از یک جرقه‌ی کوچک تا مسیر و تقویم و در نهایت دور هم جمع شدن"
              width={2172}
              height={724}
              sizes="(max-width: 900px) 94vw, 640px"
            />
          </Reveal>
          <Reveal className="lp-story__copy" delay={120}>
            <span className="lp-eyebrow">مسیر پلن</span>
            <h2 id="story-title" className="lp-title">
              از جرقه تا دورهمی
            </h2>
            <p className="lp-lead">
              یک ایده‌ی کوچک، یک مسیر روشن، و در آخر آدم‌هایی که واقعاً کنار هم می‌نشینند.
              پلن چیه؟ همین فاصله را کوتاه می‌کند.
            </p>
            <ul className="lp-points">
              <li>ایده را ثبت کن</li>
              <li>مسیر و زمان را روشن کن</li>
              <li>دور هم جمع شوید</li>
            </ul>
          </Reveal>
        </div>
      </Scene>

      <Route />

      {/* ═══════════ BEAT 1 — idea becomes a plan (clay scene) ═══════════ */}
      <Scene id="plan" labelledBy="plan-title" className="lp-beat-scene">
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
            <ul className="lp-points">
              <li>جهان تجربه و عنوان روشن</li>
              <li>زمان، مکان و نوع برگزاری</li>
              <li>ظرفیت و مدل قیمت شفاف</li>
            </ul>
            <AppLink path="/plans/new" className="btn" showExternalHint={false}>
              یه پلن بساز
            </AppLink>
          </Reveal>

          <Reveal className="lp-scene-figure" delay={120}>
            <Image
              src="/brand/story/build-a-plan.png"
              alt="کاراکتر پلن چیه؟ در حال شکل‌دادن به یک ایده و ساختن یک پلن"
              width={1672}
              height={941}
              sizes="(max-width: 900px) 92vw, 560px"
            />
          </Reveal>
        </div>
      </Scene>

      <Route />

      {/* ═══════════ BEAT 2 — the seven worlds (rail, not a card grid) ═══════════ */}
      <Scene id="worlds" labelledBy="worlds-title" className="lp-worlds-scene">
        <div className="container">
          <Reveal className="lp-section-head">
            <span className="lp-eyebrow">کشف</span>
            <h2 id="worlds-title" className="lp-title">
              هفت جهان تجربه
            </h2>
            <p className="lp-lead">
              هر تجربه در یکی از هفت جهان جای می‌گیرد. جهان‌ها محورهای مستقل کشف‌اند، نه
              دسته‌بندی سلسله‌مراتبی.
            </p>
          </Reveal>

          <div className="lp-worlds">
            {WORLDS.map((w, i) => (
              <Reveal
                key={w.id}
                delay={i * 45}
                className={i === WORLDS.length - 1 ? "lp-worlds__last" : undefined}
              >
                <AppLink
                  path={`/discover?world=${encodeURIComponent(w.id)}`}
                  className="lp-world"
                  showExternalHint={false}
                >
                  <span className="lp-world__art">
                    <Image
                      src={w.art}
                      alt={`تصویرسازی جهان ${w.label}`}
                      width={1024}
                      height={768}
                      sizes="(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 300px"
                    />
                  </span>
                  <span className="lp-world__body">
                    <span className="lp-world__icon" aria-hidden="true">
                      <WorldGlyph world={w.id} />
                    </span>
                    <span className="lp-world__text">
                      <span className="lp-world__name">{w.label}</span>
                      <span className="lp-world__blurb">{w.blurb}</span>
                    </span>
                  </span>
                </AppLink>
              </Reveal>
            ))}
          </div>
        </div>
      </Scene>

      <Route />

      {/* ═══════════ BEAT 3 — sample experiences (editorial strip) ═══════════ */}
      <Scene id="experiences" labelledBy="experiences-title" className="lp-samples-scene">
        <div className="container">
          <Reveal className="lp-section-head lp-section-head--split">
            <div>
              <span className="lp-eyebrow">نمونه‌ها</span>
              <h2 id="experiences-title" className="lp-title">
                از یک ایده تا یک تجربه
              </h2>
            </div>
            <p className="lp-lead lp-section-head__aside">
              این‌ها نمونه‌ی «نوع تجربه»اند، نه رویداد واقعی. هر پلن با اطلاعات شفاف خودش ساخته
              می‌شود.
            </p>
          </Reveal>

          <div className="lp-samples">
            {SAMPLES.map((s, i) => (
              <Reveal key={s.title} className="lp-sample" delay={i * 70}>
                <div className="lp-sample__media">
                  <Image
                    src={s.src}
                    alt={s.alt}
                    width={1536}
                    height={1024}
                    sizes="(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 300px"
                  />
                </div>
                <div className="lp-sample__body">
                  <span className="lp-sample__world">{s.world}</span>
                  <h3 className="lp-sample__title">{s.title}</h3>
                  <p className="lp-sample__note">{s.note}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </Scene>

      <Route />

      {/* ═══════════ BEAT 4 — invite a friend (clay scene, flipped) ═══════════ */}
      <Scene id="invite" labelledBy="invite-title" className="lp-beat-scene">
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
            <ul className="lp-points">
              <li>کارت دعوت قابل اشتراک</li>
              <li>پیش‌نمایش عمومی، جزئیات خصوصی</li>
              <li>پیوستن با ورود امن</li>
            </ul>
            <AppLink path="/auth" className="btn btn--soft" showExternalHint={false}>
              برای این قرار دعوت شو
            </AppLink>
          </Reveal>

          <Reveal className="lp-scene-figure" delay={120}>
            <Image
              src="/brand/story/get-together.png"
              alt="دوستان دور یک پلن مشترک جمع شده‌اند"
              width={1663}
              height={945}
              sizes="(max-width: 900px) 92vw, 560px"
            />
          </Reveal>
        </div>
      </Scene>

      <Route />

      {/* ═══════════ BEAT 5 — build a group (clay scene) ═══════════ */}
      <Scene id="groups" labelledBy="groups-title" className="lp-beat-scene">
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
            <ul className="lp-points">
              <li>گروه عمومی یا خصوصی</li>
              <li>تیم برگزارکننده با چند میزبان</li>
              <li>هماهنگی ساده با مهمان‌ها</li>
            </ul>
            <AppLink path="/groups" className="btn" showExternalHint={false}>
              دیدن گروه‌ها
            </AppLink>
          </Reveal>

          <Reveal className="lp-scene-figure" delay={120}>
            <Image
              src="/brand/story/global-remote-planning.png"
              alt="آدم‌هایی در مکان‌های مختلف که با هم یک پلن می‌سازند"
              width={1752}
              height={897}
              sizes="(max-width: 900px) 92vw, 560px"
            />
          </Reveal>
        </div>
      </Scene>

      <Route />

      {/* ═══════════ BEAT 6 — hosts + trust ═══════════ */}
      <Scene id="host" labelledBy="host-title" className="lp-host-scene">
        <div className="container">
          <Reveal className="lp-section-head">
            <span className="lp-eyebrow">میزبان</span>
            <h2 id="host-title" className="lp-title">
              برای میزبان فردی و تیم برگزارکننده
            </h2>
            <p className="lp-lead">
              کیفیت تجربه، اعتماد، اطلاعات میزبان، ظرفیت و نوع برنامه — همه روشن و قابل بررسی.
            </p>
          </Reveal>

          <div className="lp-host">
            <Reveal className="lp-host__item">
              <h3>میزبان فردی</h3>
              <p>یک تجربه‌ی کوچک و صمیمی بساز و آدم‌های اطرافت را دور هم جمع کن.</p>
              <ul>
                <li>پروفایل میزبان و سابقه‌ی تجربه‌ها</li>
                <li>ظرفیت و نوع برنامه‌ی شفاف</li>
                <li>هماهنگی ساده با مهمان‌ها</li>
              </ul>
            </Reveal>
            <Reveal className="lp-host__item" delay={90}>
              <h3>تیم و آژانس برگزارکننده</h3>
              <p>چند تجربه را با یک هویت مشترک مدیریت کن و اعتماد بساز.</p>
              <ul>
                <li>حساب تیم و چند میزبان</li>
                <li>کیفیت و اعتماد قابل مشاهده</li>
                <li>جایگاه تبلیغاتی با برچسب واضح</li>
              </ul>
            </Reveal>
          </div>

          <Reveal className="lp-trust-head" id="trust">
            <h2 className="lp-title">کیفیت و اعتماد، پیش از کمیت</h2>
            <p className="lp-lead">چند اصل که هیچ‌وقت زیر پا گذاشته نمی‌شوند.</p>
          </Reveal>
          <div className="lp-trust">
            {TRUST.map((item, i) => (
              <Reveal key={item.t} className="lp-trust__item" delay={i * 60}>
                <span className="lp-trust__mark" aria-hidden="true" />
                <h3>{item.t}</h3>
                <p>{item.d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </Scene>

      <Route />

      {/* ═══════════ FAQ ═══════════ */}
      <Scene id="faq" labelledBy="faq-title" className="lp-faq-scene">
        <div className="container container--narrow">
          <Reveal className="lp-section-head">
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
                پلن‌های تازه را کشف کن
              </AppLink>
              <AppLink path="/plans/new" className="btn btn--lg btn--ghost" showExternalHint={false}>
                یه پلن بساز
              </AppLink>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
