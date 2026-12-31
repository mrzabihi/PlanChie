/**
 * Demo-week constellation (TD-02b) — the honest dev-time answer to
 * «الان این دور و بر چه خبره؟».
 *
 * A week of fictional-but-plausible sample plans, timed RELATIVE to the
 * current instant so the now/tonight/week rails always have content in a dev
 * session. District centroids are real geography; venues are invented and
 * every item carries demo:true + source "planchie-demo" + low confidence so
 * the UI can (and must) show the «نمونه/توسعه» badge. Never presented as
 * real production data (non-negotiable #5).
 */

import type { DiscoveryPlan } from "./types";
import { windowEdges } from "./readmodel";

const MIN = 60_000;
const HOUR = 3600_000;
const DAY = 86_400_000;

export interface Seed {
  offsetMs: number;
  title: string;
  summary: string;
  world: string;
  venueName: string;
  addressBand: string;
  lat: number;
  lng: number;
  delivery: "onsite" | "online" | "hybrid";
  price: "free" | "paid";
  capacity: number | null;
  seatsTaken: number;
}

/**
 * The raw demo-week seeds, exposed for the fixture import pipeline (§4).
 * Each seed's stable external id is `demo-${index}-${world}` — the same id
 * `demoWeekPlans` assigns, so an imported row and a live demo row never
 * collide and re-import is idempotent.
 */
export function demoWeekSeeds(): Array<Seed & { externalId: string }> {
  return SEEDS.map((seed, i) => ({ ...seed, externalId: `demo-${i}-${seed.world}` }));
}

const SEEDS: Seed[] = [
  // ── live now (2) ─────────────────────────────────────────────
  {
    offsetMs: -45 * MIN, title: "شبِ شعرِ کوچه‌های پاییزی",
    summary: "میکروفون باز در یک کافهٔ کوچک؛ بیا شعرت را بخوان یا فقط گوش بده",
    world: "فرهنگ", venueName: "کافه‌نمونهٔ زعفرانیه", addressBand: "خیابان مقدس اردبیلی، زعفرانیه",
    lat: 35.8034, lng: 51.4154, delivery: "onsite", price: "free", capacity: 24, seatsTaken: 17,
  },
  {
    offsetMs: -20 * MIN, title: "گشت شبانهٔ دربند با چراغ‌قوه",
    summary: "پیاده‌روی سبک تا ارتفاع اول؛ هوای آزاد، قصه‌های مسیر و چای در خلوت",
    world: "شبانه", venueName: "نمونه: قرار میدان دربند", addressBand: "میدان دربند، تجریش",
    lat: 35.8226, lng: 51.4298, delivery: "onsite", price: "paid", capacity: 12, seatsTaken: 9,
  },
  // ── tonight (2) ──────────────────────────────────────────────
  {
    offsetMs: 0, title: "بازی‌های رومیزیِ ناآشنا", // offset resolved at build time
    summary: "شبِ امتحان‌کردن بازی‌هایی که هیچ‌وقت سراغشان نرفته‌ای؛ با آدم‌های تازه",
    world: "اجتماعی", venueName: "کافه‌نمونهٔ جم", addressBand: "خیابان کریم‌خان زند، مرکز شهر",
    lat: 35.7119, lng: 51.4078, delivery: "onsite", price: "paid", capacity: 20, seatsTaken: 8,
  },
  {
    offsetMs: 45 * MIN, title: "ورزش در پارک: یوگای غروب",
    summary: "۶۰ دقیقه کشش و تنفس روی چمن؛ زیرانداز خودت را بیاور",
    world: "آرامش", venueName: "نمونه: چمن‌گاه پارک ملت", addressBand: "پارک ملت، ولیعصر",
    lat: 35.7797, lng: 51.4034, delivery: "onsite", price: "free", capacity: 30, seatsTaken: 11,
  },
  // ── this week (5) ────────────────────────────────────────────
  {
    offsetMs: 1 * DAY + 2 * HOUR, title: "کارگاه سینی‌سازی با کاشی شکسته",
    summary: "با موزاییک‌های بازیافتی یک سینی خانه بساز؛ ابزار و متریال فراهم است",
    world: "خلاقیت", venueName: "آتلیه‌نمونهٔ یوسف‌آباد", addressBand: "خیابان سید جمال‌الدین اسدآبادی",
    lat: 35.7298, lng: 51.4034, delivery: "onsite", price: "paid", capacity: 10, seatsTaken: 4,
  },
  {
    offsetMs: 2 * DAY + 4 * HOUR, title: "پیاده‌روی در وردآورد تا موج اول",
    summary: "صعود آهسته با گروه کوچک، عکاسی از مهِ صبح؛ مناسب مبتدی",
    world: "طبیعت", venueName: "نمونه: قرارگاه پای وردآورد", addressBand: "وردآورد، کن",
    lat: 35.7661, lng: 51.1659, delivery: "onsite", price: "free", capacity: 15, seatsTaken: 6,
  },
  {
    offsetMs: 3 * DAY, title: "خوانش نمایشنامه: پرده‌خوانی «خواب پاییزی»",
    summary: "پرده‌خوانی جمعی از یک متن تازه؛ اجرا، تحلیل و بحث بعد از آن",
    world: "فرهنگ", venueName: "نمونه: سالن کوچک خانه‌هنرمندان", addressBand: "خیابان ایرانشهر",
    lat: 35.7082, lng: 51.4105, delivery: "hybrid", price: "paid", capacity: 40, seatsTaken: 19,
  },
  {
    offsetMs: 4 * DAY + 5 * HOUR, title: "شبِ موسیقی خیابانی پارک آب‌وآتش",
    summary: "چند اجرای کوتاه خیابانی زیر پل طبیعت؛ بیا گوش بده و دیر نمان",
    world: "شبانه", venueName: "نمونه: پارک آب‌وآتش", addressBand: "بزرگراه حقانی، ونک",
    lat: 35.7527, lng: 51.4192, delivery: "onsite", price: "free", capacity: null, seatsTaken: 0,
  },
  {
    offsetMs: 6 * DAY, title: "دورهمی کتاب: خواندن «ملت عشق» با هم",
    summary: "۹۰ دقیقه کتاب‌خوانی بی‌صدای گروهی در یک کتابفروشی؛ بخش کتاب‌ها را هم بگرد",
    world: "فرهنگ", venueName: "کتابفروشی‌نمونهٔ انقلاب", addressBand: "خیابان انقلاب، بین وصال و قدس",
    lat: 35.7008, lng: 51.3999, delivery: "onsite", price: "free", capacity: 16, seatsTaken: 5,
  },
  // ── soon (3) ─────────────────────────────────────────────────
  {
    offsetMs: 8 * DAY, title: "شام‌پزخانه: خوراک بادمجان و داستان",
    summary: "پختن با هم، خوردن با هم؛ هر نفر یک خاطرهٔ خوراکی تعریف می‌کند",
    world: "اجتماعی", venueName: "نمونه: مطبخ اشتراکی نیاوران", addressBand: "خیابان کامرانیه، نیاوران",
    lat: 35.8099, lng: 51.4684, delivery: "onsite", price: "paid", capacity: 14, seatsTaken: 3,
  },
  {
    offsetMs: 10 * DAY, title: "مستند و گفت‌وگو: «کویر، شهرِ دوم»",
    summary: "نمایش مستند کویرهای ایران و بعد از آن پرسش‌وپاسخ با یک کویرگرد",
    world: "طبیعت", venueName: "نمونه: آمفی‌تئاتر سرای محله", addressBand: "محلهٔ جماران",
    lat: 35.8260, lng: 51.4585, delivery: "onsite", price: "free", capacity: 50, seatsTaken: 12,
  },
  {
    offsetMs: 12 * DAY + 2 * HOUR, title: "چالش عکاسی آجر و نور",
    summary: "گشت عکاسی در بافت تاریخی؛ گوشی کافی است، سه عکس، یک نمایش کوچک آخر روز",
    world: "خلاقیت", venueName: "نمونه: قرارگاه عودلاجان", addressBand: "بافت تاریخی، عودلاجان",
    lat: 35.6772, lng: 51.4245, delivery: "onsite", price: "free", capacity: 18, seatsTaken: 2,
  },
];

function iso(ms: number): string {
  return new Date(ms).toISOString();
}

/**
 * Resolve a seed's absolute start instant for `now`. Tonight seeds resolve
 * inside the remaining local today (never earlier than 30 minutes from now —
 * or the seed honestly drops if the day has less than 30 minutes left).
 * Shared with the fixture import so an imported row and a live demo row
 * always land on the same instant.
 */
export function resolveSeedStart(seed: Seed, index: number, now: number): number | null {
  const { dayEnd } = windowEdges(now);
  const nightAnchor = Math.min(now + 90 * MIN, dayEnd - 30 * MIN);
  const nightAnchor2 = Math.min(now + 3 * HOUR, dayEnd - 5 * MIN);
  if (seed.offsetMs === 0) {
    return index === 0 && nightAnchor > now ? nightAnchor : nightAnchor2 > now ? nightAnchor2 : null;
  }
  return now + seed.offsetMs;
}

/**
 * Build the constellation anchored to `now`.
 */
export function demoWeekPlans(now: number): DiscoveryPlan[] {
  const checkedAt = iso(now);

  const items: DiscoveryPlan[] = [];
  SEEDS.forEach((seed, i) => {
    const start = resolveSeedStart(seed, i, now);
    if (start === null) return;
    items.push({
      id: `demo-${i}-${seed.world}`,
      title: seed.title,
      summary: seed.summary,
      world: seed.world,
      deliveryMode: seed.delivery,
      priceModel: seed.price,
      capacity: seed.capacity,
      seatsTaken: seed.seatsTaken,
      startsAt: iso(start),
      endsAt: iso(start + 2 * HOUR),
      venue: {
        venueName: seed.venueName,
        addressBand: seed.addressBand,
        city: "تهران",
        lat: seed.lat,
        lng: seed.lng,
      },
      live: false,
      demo: true,
      source: "planchie-demo",
      checkedAt,
      confidence: 0.3,
      artChoice: null,
    });
  });
  return items;
}