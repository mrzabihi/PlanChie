/**
 * Seed REAL attendance into the web dev store by driving the product's own
 * HTTP APIs — never by writing rows directly. For each free+open published
 * plan it:
 *   1. logs in a participant (real OTP),
 *   2. issues a real admission ticket (POST /api/tickets),
 *   3. has a curator scan the credential (POST /api/check-in) — the curator is
 *      a platform scanner, so it may admit any plan's ticket,
 *   4. submits a real rating with the verified-attendance proof
 *      (POST /api/reputation),
 *   5. triggers the passport sync (GET /api/passport/stamps) so any earned
 *      stamp is issued server-side.
 *
 * This populates the admin passports, reputation, audit and North-Star
 * surfaces with genuine records — no fabricated fixtures.
 *
 * Dev-only: requires AUTH_DEV_MODE=1 and the web server on :3000.
 * Run: node scripts/seed-attendance.mjs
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
const SERVICE_TOKEN = readEnv("../apps/web/.env.local", "ADMIN_SERVICE_TOKEN");

/**
 * The seeded curator demo account — a platform scanner.
 * Must be E.164: the OTP use-case hashes the identifier as-is, and the demo
 * seed creates the curator under `+989121111001` (what the login form sends).
 */
const CURATOR_PHONE = "+989121111001";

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

async function loginUser(phone) {
  const j = jar();
  let r = await api(j, "/api/auth/otp/request", { method: "POST", body: { identifier: phone } });
  if (r.status >= 400) throw new Error(`otp request ${r.status}: ${r.text.slice(0, 120)}`);
  r = await api(j, "/api/auth/otp/verify", { method: "POST", body: { identifier: phone, otp: OTP } });
  if (r.status >= 400) throw new Error(`otp verify ${r.status}: ${r.text.slice(0, 120)}`);
  return j;
}

const SCORES = {
  experience: { quality: 5, value: 4, organization: 4 },
  organizer: { trust: 5, communication: 4, reliability: 5 },
  group: { welcome: 4, safety: 5, connection: 4 },
};

async function main() {
  const stamp = String(Date.now()).slice(-6);
  const summary = { participants: 0, tickets: 0, checkIns: 0, ratings: 0, stamps: 0, scanFailures: {} };

  // 0. Ensure the magazine demo seed has run so the curator account exists.
  await fetch(`${BASE}/api/magazine/showcase`);

  // 1. Log in the curator (platform scanner).
  let curator;
  try {
    curator = await loginUser(CURATOR_PHONE);
  } catch (e) {
    console.error("curator login failed:", e.message);
    process.exit(1);
  }

  // 2. Read the published free plans through the admin bridge.
  const listRes = await fetch(`${BASE}/api/internal/admin/plans`, {
    headers: { authorization: `Bearer ${SERVICE_TOKEN}` },
  });
  const list = await listRes.json();
  const published = (list.rows ?? []).filter(
    (p) => p.status === "published" && p.priceModel === "free",
  );
  if (published.length === 0) {
    console.error("no free published plans — run seed-admin-demo-data.mjs first");
    process.exit(1);
  }

  // 2b. Read the group (channel) directory — the "group" rating identity
  // targets a channel id, not a plan id.
  const groupsRes = await fetch(`${BASE}/api/internal/admin/groups`, {
    headers: { authorization: `Bearer ${SERVICE_TOKEN}` },
  });
  const groupsJson = await groupsRes.json();
  const groups = groupsJson.rows ?? [];

  // 3. Create participants (real OTP logins).
  const participants = [];
  for (let i = 0; i < 5; i++) {
    const phone = `+98935${stamp.slice(0, 5)}${String(i).padStart(2, "0")}`;
    try {
      participants.push(await loginUser(phone));
      summary.participants++;
    } catch (e) {
      console.error("participant login failed:", e.message);
    }
  }
  if (participants.length === 0) {
    console.error("no participants created");
    process.exit(1);
  }

  // 4. For each plan, have a participant attend and rate it.
  for (let i = 0; i < published.length; i++) {
    const plan = published[i];
    const participant = participants[i % participants.length];

    // 4a. Issue a real ticket (participant).
    const t = await api(participant, "/api/tickets", { method: "POST", body: { planId: plan.id } });
    if (t.status >= 400 || !t.json?.ticket?.credential) continue;
    summary.tickets++;
    const credential = t.json.ticket.credential;

    // 4b. Curator scans the credential (real check-in).
    const scan = await api(curator, "/api/check-in", { method: "POST", body: { credential } });
    if (scan.status >= 400 || !scan.json?.ok) {
      const kind = scan.json?.kind ?? `http_${scan.status}`;
      summary.scanFailures[kind] = (summary.scanFailures[kind] ?? 0) + 1;
      continue;
    }
    summary.checkIns++;

    // 4c. Participant submits a rating with the verified-attendance proof.
    // Each identity targets its own entity: experience → plan, organizer →
    // host user, group → channel. The proof must carry membershipStatus.
    const identity = ["experience", "organizer", "group"][i % 3];
    const targetId =
      identity === "experience"
        ? plan.id
        : identity === "organizer"
          ? plan.hostId
          : groups.length > 0
            ? groups[i % groups.length].id
            : null;
    if (!targetId) continue;
    const rating = await api(participant, "/api/reputation", {
      method: "POST",
      body: {
        identity,
        targetId,
        planId: plan.id,
        scores: SCORES[identity],
        proof: { membershipStatus: "checked_in", planId: plan.id },
      },
    });
    if (rating.status < 400) summary.ratings++;
    else {
      const key = `rating_${rating.status}`;
      summary.scanFailures[key] = (summary.scanFailures[key] ?? 0) + 1;
    }

    // 4d. Trigger the passport sync so any earned stamp is issued.
    const sync = await api(participant, "/api/passport/stamps");
    if (sync.status < 400) {
      const before = summary.stamps;
      const count = Array.isArray(sync.json?.stamps) ? sync.json.stamps.length : 0;
      if (count > 0) summary.stamps = Math.max(before, count);
    }
  }

  console.log("attendance seeded:", JSON.stringify(summary));
}

main().catch((e) => {
  console.error("attendance seed failed:", e.message);
  process.exit(1);
});
