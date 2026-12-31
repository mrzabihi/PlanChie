import Link from "next/link";
import Image from "next/image";
import { collectDiscoveryPlans, listPublishedArticles, seedMagazineDemo } from "@planchie/core";
import { isWheelEnabled } from "@planchie/core/discovery/surprise-wheel";
import { SurpriseWheel } from "@/components/discover/surprise-wheel";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loginHref } from "@/lib/config/redirect";
import { WORLDS } from "@/lib/worlds";
import { BRAND_NAME_EN } from "@/lib/brand";
import { withPlanArtList } from "@/lib/plan-art";
import { IconPlus, IconSparkle } from "@/components/ui/icons";
import { HomeNearby } from "./home-nearby";
import { HomeCalendar } from "./home-calendar";
import { HomeWeather } from "./home-weather";
import { HomeHero } from "./home-hero";
import { HomeDayPanel } from "./home-day-panel";
import { HomeNextPlan } from "./home-next-plan";
import { HomeLiveNow } from "./home-live-now";
import { HomeRecommend } from "./home-recommend";
import { HomeSurprise } from "./home-surprise";
import { HomeMagazine } from "./home-magazine";
import { HomeSearchEntry } from "./home-search-entry";
import { HomeScrollRestore } from "./home-scroll-restore";
import {
  computeDayPanel,
  featuredPlans,
  homeBanners,
  nextPlanFor,
  surpriseCandidates,
} from "./home-data";

// Install/entry route (manifest start_url): the tab and bookmark must read
// exactly `PlanChie?` — absolute bypasses the parent template suffix.
export const metadata = { title: { absolute: BRAND_NAME_EN } };

/**
 * App home (`app.planchie.com/home`) — the decision tool for today.
 *
 * Ten data-driven sections (implementation-progress.md › «۱۰ بخش خانه»):
 * hero slides + day panel, my next plan, live now, worlds, three choices,
 * surprise, nearby feed, city calendar, destination weather, and magazine +
 * memory close. Feed sections render only honestly-labelled data
 * (non-negotiable #5: no fabricated data presented as real).
 */
export default async function AppHomePage() {
  const now = Date.now();
  const user = await getCurrentUser();

  // RG02 — resolve the plan's chosen sticker server-side so the live rail is
  // sticker-first like every other discovery surface.
  const liveItems = withPlanArtList(collectDiscoveryPlans({ when: "now", limit: 4 }, now).items);
  const liveCount = collectDiscoveryPlans({}, now).counts.now;
  const recs = featuredPlans(now);
  const slides = homeBanners();
  const surprise = surpriseCandidates(now);
  const nextPlan = nextPlanFor(user);
  const dayPanel = computeDayPanel(now, liveCount);
  // §7 — the home wheel is the same server-authoritative engine as discover.
  // When the policy disables the wheel (or emergency-stops it), the previous
  // static «غافلگیرم کن» path stays as the fallback.
  const wheelEnabled = isWheelEnabled();
  const homeFilters = { when: "soon" as const, tz: "Asia/Tehran" };

  seedMagazineDemo();
  const articles = await listPublishedArticles(3);

  return (
    <div className="container">
      <HomeScrollRestore />

      {/* ── 1. Hero slides + day panel ─────────────────────────────────── */}
      <section className="home-hero" aria-label="پلن‌چیه؟">
        <div className="home-hero__day">
          <HomeDayPanel data={dayPanel} />
        </div>
        <div className="home-hero__main">
          <HomeHero slides={slides} />
        </div>
      </section>

      {/* ── 2. برنامه بعدی من (conditional — no empty row) ─────────────── */}
      {nextPlan && <HomeNextPlan plan={nextPlan} />}

      {/* ── 2b. جست‌وجو (SR01) ─────────────────────────────────────────── */}
      <HomeSearchEntry />

      {/* ── 3. زنده‌ها ──────────────────────────────────────────────────── */}
      <HomeLiveNow items={liveItems} />

      {/* ── 4. هفت جهان تجربه ───────────────────────────────────────────── */}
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

      {/* ── 5. سه انتخاب امروز ──────────────────────────────────────────── */}
      <HomeRecommend items={recs} />

      {/* ── 6. غافلگیرم کن ──────────────────────────────────────────────── */}
      {wheelEnabled ? (
        <section className="surprise-v2" aria-labelledby="surprise-title">
          <div className="sec-head">
            <div>
              <span className="eyebrow">
                <IconSparkle size={14} aria-hidden="true" /> غافلگیرم کن
              </span>
              <h2 id="surprise-title" className="sec-head__title">
                امروز چی رو امتحان کنیم؟
              </h2>
              <p className="sec-head__lead">مناسب خودت، ولی رندوم — بچرخون و ببین.</p>
            </div>
          </div>
          <SurpriseWheel filters={homeFilters} tz="Asia/Tehran" placement="home" />
        </section>
      ) : (
        <HomeSurprise candidates={surprise} />
      )}

      {/* ── 7. Feed: همین دور و بر ──────────────────────────────────────── */}
      <HomeNearby now={now} />

      {/* ── 8. تقویم شهر ────────────────────────────────────────────────── */}
      <HomeCalendar now={now} />

      {/* ── 9. هوای مقصدها ──────────────────────────────────────────────── */}
      <HomeWeather />

      {/* ── 10. مجله + ردّ این روز رو نگه دار ───────────────────────────── */}
      <HomeMagazine articles={articles} />

      <section className="home-memory" aria-labelledby="memory-title">
        <div className="home-memory__copy">
          <span className="eyebrow">خاطره</span>
          <h2 id="memory-title" className="home-memory__title">
            ردّ این روز رو نگه دار
          </h2>
          <p className="home-memory__lead">
            تجربه‌ها را مرور کن و این روز را با یک خاطره ماندگار کن.
          </p>
        </div>
        <div className="home-memory__actions">
          <Link href="/magazine/write" className="btn">
            <IconSparkle size={18} />
            <span>خاطره بنویس</span>
          </Link>
          <Link href={user ? "/plans/new" : loginHref("/plans/new")} className="btn btn--soft">
            <IconPlus size={18} />
            <span>یه پلن بساز</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
