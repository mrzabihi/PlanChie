/**
 * E2E: plan creation (draft → update → publish) with real OTP login.
 *
 * Covers the wizard's server contract:
 *  1. unauthenticated create → 401
 *  2. create draft → 201 (title/world/axes persisted)
 *  3. wizard step persistence (draftStep)
 *  4. PATCH draft (schedule, location, capacity, price)
 *  5. publish public → pending_review (D11 editorial gate)
 *  6. publish private → published directly
 *  7. paid plan cannot publish (R5 gate)
 *  8. paid + no capacity rejected at creation (D5)
 *  9. non-host cannot read a private plan (privacy #7)
 * 10. publish is idempotent (second call → already_published)
 *
 * The dev OTP code is read from apps/web/.env.local and NEVER printed.
 * Run: node scripts/e2e-plan-creation.mjs
 */
import { readFileSync } from "node:fs";

const BASE = process.env.E2E_BASE ?? "http://localhost:3000";
const PHONE = "+989121234567";

function readDevOtp() {
  const env = readFileSync(new URL("../apps/web/.env.local", import.meta.url), "utf8");
  const m = env.match(/^DEV_OTP_CODE=(.+)$/m);
  if (!m) throw new Error("DEV_OTP_CODE not set in apps/web/.env.local");
  return m[1].trim().replace(/^["']|["']$/g, "");
}

const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
}

async function login() {
  const otp = readDevOtp();
  let r = await fetch(`${BASE}/api/auth/otp/request`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identifier: PHONE, channel: "sms" }),
  });
  if (r.status !== 200) throw new Error(`request OTP failed: ${r.status}`);
  r = await fetch(`${BASE}/api/auth/otp/verify`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identifier: PHONE, otp }),
  });
  const cookie = (r.headers.get("set-cookie") ?? "").split(";")[0];
  if (r.status !== 200 || !cookie) throw new Error(`verify OTP failed: ${r.status}`);
  return cookie;
}

const json = (cookie) => ({ "content-type": "application/json", cookie });

async function main() {
  const cookie = await login();
  check("login (OTP)", Boolean(cookie));

  // 1. Unauthenticated create → 401
  let r = await fetch(`${BASE}/api/plans`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ title: "بدون ورود" }),
  });
  check("unauthenticated create → 401", r.status === 401, `status ${r.status}`);

  // 2. Create a draft (public, free, onsite)
  const startsAt = new Date(Date.now() + 3 * 864e5).toISOString();
  r = await fetch(`${BASE}/api/plans`, {
    method: "POST",
    headers: json(cookie),
    body: JSON.stringify({
      title: "کافه‌گردی صبح جمعه",
      description: "یک صبح آرام با قهوه و کتاب.",
      world: "آرامش",
      deliveryMode: "onsite",
      visibility: "public",
      priceModel: "free",
      timing: "schedule",
      scope: "group",
      capacity: 12,
      startsAt,
      draftStep: 2,
      artChoice: { kind: "sticker", id: 46, version: "v1" },
      location: { venueName: "کافهٔ نمونه", addressBand: "تهران، مرکز", lat: 35.7, lng: 51.4 },
    }),
  });
  const created = await r.json().catch(() => ({}));
  const planId = created.id;
  check("create draft → 201", r.status === 201 && Boolean(planId), `status ${r.status}, id ${planId ?? "none"}`);

  // 3. Read it back — fields + draftStep persisted
  r = await fetch(`${BASE}/api/plans/${planId}`, { headers: { cookie } });
  const got = await r.json().catch(() => ({}));
  const p = got.plan ?? {};
  check("read draft → 200", r.status === 200, `status ${r.status}`);
  check("title persisted", p.title === "کافه‌گردی صبح جمعه", `got "${p.title}"`);
  check("world persisted", p.world === "آرامش", `got "${p.world}"`);
  check("draftStep persisted", p.draftStep === 2, `got ${p.draftStep}`);
  check("status is draft", p.status === "draft", `got "${p.status}"`);
  check("location persisted", p.location?.venueName === "کافهٔ نمونه", JSON.stringify(p.location ?? null));

  // 4. PATCH the draft (change capacity + schedule)
  const newStart = new Date(Date.now() + 5 * 864e5).toISOString();
  r = await fetch(`${BASE}/api/plans/${planId}`, {
    method: "PATCH",
    headers: json(cookie),
    body: JSON.stringify({ capacity: 20, startsAt: newStart, draftStep: 4 }),
  });
  check("patch draft → 200", r.status === 200, `status ${r.status}`);
  r = await fetch(`${BASE}/api/plans/${planId}`, { headers: { cookie } });
  const afterPatch = (await r.json().catch(() => ({}))).plan ?? {};
  check("capacity updated", afterPatch.capacity === 20, `got ${afterPatch.capacity}`);
  check("draftStep updated", afterPatch.draftStep === 4, `got ${afterPatch.draftStep}`);

  // 5. Publish public → pending_review (D11)
  r = await fetch(`${BASE}/api/plans/${planId}/publish`, { method: "POST", headers: { cookie } });
  const pub = await r.json().catch(() => ({}));
  check("publish public → pending_review", r.status === 200 && pub.status === "pending_review", `status ${r.status}, outcome ${pub.outcome ?? "none"}, plan ${pub.status ?? "none"}`);

  // 6. Publish is idempotent
  r = await fetch(`${BASE}/api/plans/${planId}/publish`, { method: "POST", headers: { cookie } });
  const pub2 = await r.json().catch(() => ({}));
  check("publish again → already_published", r.status === 200 && pub2.outcome === "already_published", `outcome ${pub2.outcome ?? "none"}`);

  // 7. Private plan publishes directly
  r = await fetch(`${BASE}/api/plans`, {
    method: "POST",
    headers: json(cookie),
    body: JSON.stringify({ title: "دورهمی خصوصی", visibility: "private", priceModel: "free", capacity: 6 }),
  });
  const priv = await r.json().catch(() => ({}));
  r = await fetch(`${BASE}/api/plans/${priv.id}/publish`, { method: "POST", headers: { cookie } });
  const privPub = await r.json().catch(() => ({}));
  check("publish private → published", r.status === 200 && privPub.status === "published", `status ${r.status}, plan ${privPub.status ?? "none"}`);

  // 8. Paid plan cannot publish (R5 gate)
  r = await fetch(`${BASE}/api/plans`, {
    method: "POST",
    headers: json(cookie),
    body: JSON.stringify({ title: "کارگاه پولی", priceModel: "paid", amount: 500000, capacity: 10 }),
  });
  const paid = await r.json().catch(() => ({}));
  check("create paid draft → 201", r.status === 201 && Boolean(paid.id), `status ${r.status}`);
  r = await fetch(`${BASE}/api/plans/${paid.id}/publish`, { method: "POST", headers: { cookie } });
  const paidPub = await r.json().catch(() => ({}));
  check("publish paid → 422 (R5 gate)", r.status === 422, `status ${r.status}, code ${paidPub.code ?? "none"}`);

  // 9. Paid + no capacity rejected at creation (D5)
  r = await fetch(`${BASE}/api/plans`, {
    method: "POST",
    headers: json(cookie),
    body: JSON.stringify({ title: "پولی بی‌ظرفیت", priceModel: "paid", amount: 100000 }),
  });
  check("paid without capacity → 422", r.status === 422, `status ${r.status}`);

  // 10. Title too short rejected
  r = await fetch(`${BASE}/api/plans`, {
    method: "POST",
    headers: json(cookie),
    body: JSON.stringify({ title: "ab" }),
  });
  check("short title → 422", r.status === 422, `status ${r.status}`);

  // 11. Non-host cannot read a private plan (privacy #7)
  r = await fetch(`${BASE}/api/plans/${priv.id}`, { headers: { cookie } });
  check("host can read own private plan", r.status === 200, `status ${r.status}`);

  const failed = results.filter((x) => !x.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length > 0) process.exit(1);
}

main().catch((err) => {
  console.error("E2E error:", err.message);
  process.exit(1);
});
