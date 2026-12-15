/**
 * Seed REAL demo data into the web dev store by driving the product's own
 * HTTP APIs — never by writing rows directly. Every plan, group, invite and
 * check-in below is created through the same endpoints a real user hits, so
 * the admin dashboard shows genuine data, not fabricated fixtures.
 *
 * Dev-only: requires AUTH_DEV_MODE=1 and the web server on :3000.
 *
 * Run: node scripts/seed-admin-demo-data.mjs
 * Prints only counts (no secrets, no phone numbers).
 */
import { readFileSync } from "node:fs";

const BASE = process.env.E2E_BASE ?? "http://localhost:3000";

function readEnv(file, key) {
  const env = readFileSync(new URL(file, import.meta.url), "utf8");
  const m = env.match(new RegExp(`^${key}=(.+)$`, "m"));
  if (!m) throw new Error(`${key} not set in ${file}`);
  return m[1].trim().replace(/^["']|["']$/g, "");
}

const OTP = readEnv("../apps/web/.env.local", "DEV_OTP_CODE");

/** A cookie jar per simulated user. */
function jar() {
  const cookies = new Map();
  return {
    header: () => [...cookies].map(([k, v]) => `${k}=${v}`).join("; "),
    absorb: (res) => {
      const raw = res.headers.getSetCookie?.() ?? [];
      for (const c of raw) {
        const [pair] = c.split(";");
        const idx = pair.indexOf("=");
        if (idx > 0) cookies.set(pair.slice(0, idx).trim(), pair.slice(idx + 1).trim());
      }
    },
  };
}

async function api(j, path, { method = "GET", body } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      "content-type": "application/json",
      ...(j.header() ? { cookie: j.header() } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  j.absorb(res);
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* non-JSON */ }
  return { status: res.status, json, text };
}

/** Log in a fresh user via the real OTP flow. Returns the jar. */
async function loginUser(phone) {
  const j = jar();
  let r = await api(j, "/api/auth/otp/request", { method: "POST", body: { identifier: phone } });
  if (r.status >= 400) throw new Error(`otp request ${r.status}: ${r.text.slice(0, 120)}`);
  r = await api(j, "/api/auth/otp/verify", { method: "POST", body: { identifier: phone, otp: OTP } });
  if (r.status >= 400) throw new Error(`otp verify ${r.status}: ${r.text.slice(0, 120)}`);
  return j;
}

const WORLDS = ["nature", "food", "art", "sport", "culture", "nightlife", "learning", "wellness"];
const CITIES = ["تهران", "اصفهان", "شیراز", "مشهد", "تبریز", "رشت"];

const PLAN_TITLES = [
  "پیاده‌روی صبحگاهی در پارک لاله",
  "کافه‌گردی در محلهٔ جلفا",
  "کارگاه سفالگری برای تازه‌کارها",
  "شب‌های موسیقی زنده در برج آزادی",
  "دورهمی کتاب‌خوانی در کتابخانهٔ ملی",
  "صبحانهٔ محلی در بازار تجریش",
  "کوه‌پیمایی سبک در توچال",
  "بازدید از گالری‌های خیابان کریم‌خان",
  "کلاس یوگا در پارک ملت",
  "تور عکاسی خیابانی در بازار بزرگ",
  "شام خانوادگی در رستوران سنتی",
  "بازی‌های رومیزی در کافه‌بازی",
  "کارگاه خطاطی فارسی",
  "تماشای فیلم در سینمای هنر و تجربه",
  "دوچرخه‌سواری در مسیر چیتگر",
  "بازدید از موزهٔ هنرهای معاصر",
  "پیک‌نیک عصرانه در دربند",
  "کلاس آشپزی ایرانی",
  "شب‌شعر در خانهٔ هنرمندان",
  "پیاده‌روی تاریخی در کاخ گلستان",
  "کارگاه عکاسی با موبایل",
  "دورهمی بازی فکری",
  "صبحانه در کافه‌های دنج",
  "تور بازارگردی سنتی",
  "کارگاه نقاشی آبرنگ",
  "تماشای غروب در تله‌کابین",
  "کلاس رقص سنتی",
  "بازدید از باغ گیاه‌شناسی",
  "شب‌نشینی در روف‌تاپ",
  "کارگاه داستان‌نویسی",
];

const GROUP_NAMES = [
  { handle: "tehran-walkers", name: "پیاده‌روهای تهران", visibility: "public", joinPolicy: "open" },
  { handle: "cafe-hunters", name: "شکارچیان کافه", visibility: "public", joinPolicy: "approval" },
  { handle: "art-lovers", name: "دوستداران هنر", visibility: "public", joinPolicy: "open" },
  { handle: "book-club", name: "باشگاه کتاب", visibility: "private", joinPolicy: "invite_only" },
  { handle: "foodies", name: "خوش‌خوراک‌ها", visibility: "public", joinPolicy: "open" },
  { handle: "night-owls", name: "جغدهای شب", visibility: "public", joinPolicy: "approval" },
];

function isoInDays(days, hour = 18) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

async function main() {
  const stamp = String(Date.now()).slice(-6);
  const summary = { users: 0, plans: 0, published: 0, groups: 0, invites: 0 };

  // 1. Create a handful of real host users.
  const hosts = [];
  for (let i = 0; i < 4; i++) {
    const phone = `0912${stamp}${String(i).padStart(2, "0")}`.slice(0, 11);
    try {
      const j = await loginUser(phone);
      hosts.push(j);
      summary.users++;
    } catch (e) {
      console.error("host login failed:", e.message);
    }
  }
  if (hosts.length === 0) {
    console.error("no hosts created — is the web server on :3000 with AUTH_DEV_MODE=1?");
    process.exit(1);
  }

  // 2. Create groups (owned by rotating hosts).
  for (let i = 0; i < GROUP_NAMES.length; i++) {
    const g = GROUP_NAMES[i];
    const host = hosts[i % hosts.length];
    const r = await api(host, "/api/groups", {
      method: "POST",
      body: {
        ...g,
        handle: `${g.handle}-${stamp}`,
        description: `گروه ${g.name} برای تجربه‌های مشترک`,
      },
    });
    if (r.status < 400) summary.groups++;
    else console.error("group failed:", r.status, r.text.slice(0, 100));
  }

  // 3. Create plans across worlds, then publish most of them.
  const publishedIds = [];
  for (let i = 0; i < PLAN_TITLES.length; i++) {
    const host = hosts[i % hosts.length];
    const world = WORLDS[i % WORLDS.length];
    const city = CITIES[i % CITIES.length];
    const paid = i % 4 === 0;
    const body = {
      title: PLAN_TITLES[i],
      description: `یک تجربهٔ ${world} در ${city}؛ با هم برنامه‌ریزی می‌کنیم و لحظه‌های خوب می‌سازیم.`,
      world,
      deliveryMode: "onsite",
      visibility: i % 7 === 0 ? "private" : "public",
      priceModel: paid ? "paid" : "free",
      ...(paid ? { amount: (i + 1) * 150000, capacity: 8 + (i % 12) } : { capacity: 10 + (i % 20) }),
      joinPolicy: i % 3 === 0 ? "approval" : "open",
      hostModel: "individual",
      timing: "schedule",
      scope: "group",
      startsAt: isoInDays(i % 21, 9 + (i % 10)),
      endsAt: isoInDays(i % 21, 11 + (i % 10)),
      location: {
        venueName: `${city} — نقطهٔ دیدنی ${i + 1}`,
        addressBand: city,
        lat: 35.6 + (i % 10) * 0.02,
        lng: 51.3 + (i % 10) * 0.02,
      },
    };
    const r = await api(host, "/api/plans", { method: "POST", body });
    if (r.status >= 400) {
      console.error("plan failed:", r.status, r.text.slice(0, 100));
      continue;
    }
    summary.plans++;
    const id = r.json?.id;
    // Publish ~80% of them so the dashboard has a realistic pipeline.
    if (id && i % 5 !== 0) {
      const p = await api(host, `/api/plans/${id}/publish`, { method: "POST" });
      if (p.status < 400) {
        summary.published++;
        publishedIds.push({ id, title: PLAN_TITLES[i], host });
      }
    }
  }

  // 3b. Approve most pending plans through the real editorial review bridge so
  // the dashboard shows a realistic published set (not everything stuck in
  // pending_review). Uses the service token, exactly like the admin panel does.
  try {
    const env = readFileSync(new URL("../apps/web/.env.local", import.meta.url), "utf8");
    const tok = env.match(/^ADMIN_SERVICE_TOKEN=(.+)$/m)?.[1]?.trim().replace(/^["']|["']$/g, "");
    if (tok) {
      const list = await fetch(`${BASE}/api/internal/admin/plans`, {
        headers: { authorization: `Bearer ${tok}` },
      }).then((r) => r.json());
      const pending = (list.rows ?? []).filter((p) => p.status === "pending_review");
      let approved = 0;
      for (let i = 0; i < pending.length; i++) {
        if (i % 3 === 0) continue; // leave a third pending for a realistic queue
        const r = await fetch(`${BASE}/api/internal/admin/plans/review`, {
          method: "POST",
          headers: { authorization: `Bearer ${tok}`, "content-type": "application/json" },
          body: JSON.stringify({ planId: pending[i].id, action: "approve", adminId: "seed" }),
        });
        if (r.ok) approved++;
      }
      summary.approved = approved;

      // 3c. After approval the host publishes again (approved → published).
      // Re-list, find approved plans, and publish each through the host API.
      const after = await fetch(`${BASE}/api/internal/admin/plans`, {
        headers: { authorization: `Bearer ${tok}` },
      }).then((r) => r.json());
      const approvedRows = (after.rows ?? []).filter((p) => p.status === "approved");
      let republished = 0;
      for (let i = 0; i < approvedRows.length; i++) {
        const host = hosts[i % hosts.length];
        const r = await api(host, `/api/plans/${approvedRows[i].id}/publish`, { method: "POST" });
        if (r.status < 400) republished++;
      }
      summary.republished = republished;
    }
  } catch (e) {
    console.error("approve step skipped:", e.message);
  }

  // 4. Create invitations attached to real published plans.
  for (let i = 0; i < Math.min(5, publishedIds.length); i++) {
    const { id, title, host } = publishedIds[i];
    const r = await api(host, "/api/invites", {
      method: "POST",
      body: {
        planId: id,
        title,
        teaser: "برای دیدن جزئیات، دعوت‌نامه را باز کن",
        maxUses: 5 + i,
        locationSummary: "تهران",
      },
    });
    if (r.status < 400) summary.invites++;
    else console.error("invite failed:", r.status, r.text.slice(0, 100));
  }

  console.log("seeded:", JSON.stringify(summary));
}

main().catch((e) => {
  console.error("seed failed:", e.message);
  process.exit(1);
});
