import {
  collectDiscoveryPlans,
  collectSurprise,
  devListPlansByHost,
  faDigits,
  formatJalali,
  isDevPlanMode,
  jalaliMonthName,
  jalaliWeekday,
  listActiveBanners,
  listActiveFeatured,
  PERSIAN_WEEKDAYS,
  seedContentDemo,
  toJalali,
  type DiscoveryPlan,
} from "@planchie/core";
import type { CurrentUser } from "@/lib/auth/current-user";
import { withPlanArt, withPlanArtList } from "@/lib/plan-art";

/**
 * Server-only data assembly for the app home (`app.planchie.com/home`).
 *
 * Every time-sensitive value here is either (a) a real Jalali/clock computation,
 * or (b) an honestly-labelled sample from the discovery demo constellation
 * (non-negotiable #5 — no fabricated data presented as real). Client components
 * receive only serialisable props; they never import `@planchie/core`.
 */

const TEHRAN_TZ = "Asia/Tehran";

/** One managed hero slide (content + art from `Visual Identity/Assets/ILLUSTRATION/Hero`). */
export interface HomeSlide {
  id: string;
  title: string;
  lead: string;
  cta: string;
  href: string;
  /** Wide (1536×1024) desktop art. */
  desktop: string;
  /** Smaller (768×512) art — same 3:2 composition, lighter payload. */
  mobile: string;
  alt: string;
}

/** The eight packaged brand hero slides. Real brand content, not campaign data. */
export const HOME_SLIDES: HomeSlide[] = [
  {
    id: "nearby",
    title: "همین الان، این دور و بر چه خبره؟",
    lead: "پیاده‌ای یا با ماشین تو راهی؟ ببین همین حالا نزدیکت چه تجربه‌هایی در جریانه.",
    cta: "ببین چه خبره",
    href: "/discover?when=now",
    desktop: "/brand/hero/08-nearby-1536.webp",
    mobile: "/brand/hero/08-nearby-768.webp",
    alt: "نقشه تاشو با خودرو، رد پا، ساعت و نشانه‌های رویداد زنده",
  },
  {
    id: "idea",
    title: "یک فکر کوچک، یک پلن واقعی",
    lead: "تجربه‌های تازه رو کشف کن و از یک ایده‌ی ساده یک دورهمی واقعی بساز.",
    cta: "پلن بساز",
    href: "/plans/new",
    desktop: "/brand/hero/01-idea-1536.webp",
    mobile: "/brand/hero/01-idea-768.webp",
    alt: "کمپ کوچکی درون یک لامپ روشن با دو فنجان روی زیرانداز",
  },
  {
    id: "city",
    title: "وقت خوبِ بعدیت، یک گوشه‌ی شهر منتظرته",
    lead: "تجربه‌های شهر را بگرد و برای بعدی‌ات یک وقت تازه رزرو کن.",
    cta: "کشف تجربه‌ها",
    href: "/discover",
    desktop: "/brand/hero/02-city-1536.webp",
    mobile: "/brand/hero/02-city-768.webp",
    alt: "کافه‌ای روشن و برج میلاد در پس‌زمینه",
  },
  {
    id: "invitation",
    title: "دور هم بودن، از یک کارت دعوت شروع می‌شه",
    lead: "دوست‌هایت را خبر کن و با یک دعوت امن به جمع برسان.",
    cta: "گروه بساز",
    href: "/groups",
    desktop: "/brand/hero/04-invitation-1536.webp",
    mobile: "/brand/hero/04-invitation-768.webp",
    alt: "دعوت‌نامه قفل‌دار با کاراکترها",
  },
  {
    id: "five-steps",
    title: "پنج قدم تا یک پلن آماده‌ی دعوت",
    lead: "چه تجربه‌ای، چه زمانی، کجا، با کی و با چه هزینه‌ای؟ پیش‌نویست ذخیره می‌شود تا هر وقت ادامه بدهی.",
    cta: "شروع کن",
    href: "/plans/new",
    desktop: "/brand/hero/03-five-steps-1536.webp",
    mobile: "/brand/hero/03-five-steps-768.webp",
    alt: "دفتر برنامه‌ریزی با پنج نشانه تجربه، ساعت، مکان، همراه و هزینه",
  },
  {
    id: "same-path",
    title: "رفیق‌های هم‌مسیر، ایده‌های تازه",
    lead: "با آدم‌های هم‌علاقه آشنا شو و از تجربه‌هایشان ایده بگیر.",
    cta: "هم‌مسیرها را پیدا کن",
    href: "/discover",
    desktop: "/brand/hero/05-same-path-1536.webp",
    mobile: "/brand/hero/05-same-path-768.webp",
    alt: "کاراکترهایی که در یک مسیر با هم قدم می‌زنند",
  },
  {
    id: "passport",
    title: "گذرنامه‌ای که تجربه‌هات توش ثبت می‌شه",
    lead: "هر تجربه‌ات یک مُهر است. ردی که از روزها و آدم‌ها می‌ماند.",
    cta: "گذرنامه من",
    href: "/profile",
    desktop: "/brand/hero/06-passport-1536.webp",
    mobile: "/brand/hero/06-passport-768.webp",
    alt: "گذرنامه‌ی تجربه‌ها با مُهر و نشان",
  },
  {
    id: "host",
    title: "پلن پیدا کن و شرکت کن، یا خودت میزبان باش",
    lead: "یک تجربه رزرو کن، یا تجربه‌ی خودت را برای دیگران بچین.",
    cta: "میزبان شو",
    href: "/plans/new",
    desktop: "/brand/hero/07-host-1536.webp",
    mobile: "/brand/hero/07-host-768.webp",
    alt: "بلندگو با بلیت‌های موسیقی، کمپ و کافه و سکه‌های طلایی",
  },
];

/** Serialisable props for the client day-panel (city / clock / date / live count). */
export interface DayPanelData {
  weekday: string;
  day: string;
  month: string;
  year: string;
  dateLong: string;
  /** Initial clock string (client keeps it ticking). */
  time: string;
  liveCount: number;
}

export function computeDayPanel(now: number, liveCount: number): DayPanelData {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: TEHRAN_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = Object.fromEntries(
    fmt
      .formatToParts(new Date(now))
      .filter((p) => p.type !== "literal")
      .map((p) => [p.type, p.value]),
  );
  const j = toJalali(Number(parts.year), Number(parts.month), Number(parts.day));
  const weekday = PERSIAN_WEEKDAYS[jalaliWeekday(j.jy, j.jm, j.jd)] ?? "";
  const time = new Intl.DateTimeFormat("fa-IR", {
    timeZone: TEHRAN_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(now));

  return {
    weekday,
    day: faDigits(j.jd),
    month: jalaliMonthName(j.jm),
    year: faDigits(j.jy),
    dateLong: `${weekday} ${formatJalali(j.jy, j.jm, j.jd)}`,
    time,
    liveCount,
  };
}

/** The signed-in user's next upcoming plan (dev store), or null when absent. */
export interface NextPlanData {
  id: string;
  title: string;
  world: string | null;
  whenFa: string | null;
}

export function nextPlanFor(user: CurrentUser | null): NextPlanData | null {
  if (!user || !isDevPlanMode()) return null;
  const plans = devListPlansByHost(user.userId).filter((p) => p.deletedAt === null);
  if (plans.length === 0) return null;

  const nowIso = new Date().toISOString();
  const upcoming =
    plans
      .filter((p) => p.startsAt && p.startsAt >= nowIso)
      .sort((a, b) => (a.startsAt ?? "").localeCompare(b.startsAt ?? ""))[0] ??
    plans.sort((a, b) => b.createdAt - a.createdAt)[0];

  if (!upcoming) return null;
  return {
    id: upcoming.id,
    title: upcoming.title,
    world: upcoming.world,
    whenFa: upcoming.startsAt
      ? new Intl.DateTimeFormat("fa-IR", {
          dateStyle: "medium",
          timeStyle: "short",
          timeZone: upcoming.timezone || TEHRAN_TZ,
        }).format(new Date(upcoming.startsAt))
      : null,
  };
}

/** One «چقدر وقت داری؟» surprise tier. */
export interface SurpriseCandidate {
  id: "now" | "tonight" | "week";
  label: string;
  plan: DiscoveryPlan | null;
  reason: string | null;
}

export function surpriseCandidates(now: number): SurpriseCandidate[] {
  const tiers: { id: SurpriseCandidate["id"]; label: string }[] = [
    { id: "now", label: "الان" },
    { id: "tonight", label: "امشب" },
    { id: "week", label: "این هفته" },
  ];
  return tiers.map((t) => {
    const r = collectSurprise({ when: t.id }, now);
    return {
      id: t.id,
      label: t.label,
      plan: r.plan ? withPlanArt(r.plan) : null,
      reason: r.reason_fa,
    };
  });
}

/** Three diverse, server-ranked picks (live / tonight / week). */
export function recommendations(now: number): DiscoveryPlan[] {
  const picks: DiscoveryPlan[] = [];
  const seen = new Set<string>();
  for (const when of ["now", "tonight", "week"] as const) {
    const r = collectDiscoveryPlans({ when, limit: 3 }, now);
    for (const p of withPlanArtList(r.items)) {
      if (!seen.has(p.id)) {
        seen.add(p.id);
        picks.push(p);
        break;
      }
    }
  }
  if (picks.length < 3) {
    for (const p of withPlanArtList(collectDiscoveryPlans({ limit: 6 }, now).items)) {
      if (picks.length >= 3) break;
      if (!seen.has(p.id)) {
        seen.add(p.id);
        picks.push(p);
      }
    }
  }
  return picks.slice(0, 3);
}

/**
 * Hero slides — DATA-DRIVEN from the content store (`content_banner`).
 * Falls back to the packaged `HOME_SLIDES` when the admin has no active
 * banners (e.g. prod before migration 0020 is seeded). This is what makes
 * «بنر» in the admin content architecture actually shape the home.
 */
export function homeBanners(): HomeSlide[] {
  seedContentDemo();
  const banners = listActiveBanners();
  if (banners.length === 0) return HOME_SLIDES;
  return banners.map((b) => ({
    id: b.slotKey,
    title: b.title,
    lead: b.lead,
    cta: b.cta,
    href: b.href,
    desktop: b.desktop,
    mobile: b.mobile,
    alt: b.alt,
  }));
}

/**
 * Three choices — DATA-DRIVEN from the content store (`content_featured_plan`).
 * Admin-pinned plans lead; any shortfall is filled from the honest ranked
 * `recommendations` fallback. Pins that no longer resolve to a discoverable
 * plan are silently dropped (never fabricated).
 */
export function featuredPlans(now: number): DiscoveryPlan[] {
  seedContentDemo();
  const pins = listActiveFeatured();
  const all = withPlanArtList(collectDiscoveryPlans({ limit: 60 }, now).items);
  const byId = new Map(all.map((p) => [p.id, p]));

  const picks: DiscoveryPlan[] = [];
  for (const f of pins) {
    const p = byId.get(f.planId);
    if (p && !picks.some((x) => x.id === p.id)) picks.push(p);
    if (picks.length >= 3) break;
  }

  if (picks.length < 3) {
    const seen = new Set(picks.map((p) => p.id));
    for (const p of recommendations(now)) {
      if (picks.length >= 3) break;
      if (!seen.has(p.id)) {
        seen.add(p.id);
        picks.push(p);
      }
    }
  }
  return picks.slice(0, 3);
}
