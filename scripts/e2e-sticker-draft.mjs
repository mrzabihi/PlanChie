/**
 * End-to-end proof that a NO 6 sticker choice survives the real draft
 * round-trip: create a draft with an explicit sticker id from the NO 6 pack
 * (449–816), read it back, and confirm the same id is returned.
 *
 * Logs in with the real OTP flow in memory (the dev code is read from
 * .env.local and never printed). Writes nothing but the assertion result.
 *
 * Run: node scripts/e2e-sticker-draft.mjs
 */
import { readFileSync } from "node:fs";

const BASE = process.env.E2E_WEB_BASE ?? "http://localhost:3000";
const PHONE = process.env.E2E_PHONE ?? "09121111001";
const NO6_ID = 449; // first NO 6 sticker

function readEnv(key) {
  const env = readFileSync(new URL("../apps/web/.env.local", import.meta.url), "utf8");
  const m = env.match(new RegExp(`^${key}=(.+)$`, "m"));
  if (!m) throw new Error(`${key} not set`);
  return m[1].trim().replace(/^["']|["']$/g, "");
}

async function login() {
  const code = readEnv("DEV_OTP_CODE");
  const r1 = await fetch(`${BASE}/api/auth/otp/request`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identifier: PHONE, channel: "sms" }),
  });
  if (!r1.ok) throw new Error(`otp request ${r1.status}`);
  const r2 = await fetch(`${BASE}/api/auth/otp/verify`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identifier: PHONE, otp: code }),
  });
  if (!r2.ok) throw new Error(`otp verify ${r2.status}`);
  const cookie = (r2.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
  if (!cookie) throw new Error("no session cookie");
  return cookie;
}

async function main() {
  const cookie = await login();
  const headers = { cookie, "content-type": "application/json" };

  // 1. Create a draft with an explicit NO 6 sticker.
  const createRes = await fetch(`${BASE}/api/plans`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      title: "تست استیکر NO 6",
      world: "طبیعت",
      artChoice: { kind: "sticker", id: NO6_ID, version: "v1" },
      draftStep: 0,
    }),
  });
  const created = await createRes.json();
  if (!createRes.ok) throw new Error(`create ${createRes.status}: ${JSON.stringify(created)}`);
  const id = created.id;
  if (!id) throw new Error("no plan id returned");

  // 2. Read it back.
  const getRes = await fetch(`${BASE}/api/plans/${id}`, { headers: { cookie } });
  const got = await getRes.json();
  if (!getRes.ok) throw new Error(`get ${getRes.status}: ${JSON.stringify(got)}`);

  const plan = got.plan ?? got;
  const art = plan.artChoice ?? plan.art_choice;
  const ok = art && art.kind === "sticker" && art.id === NO6_ID;

  console.log(`created draft ${id}`);
  console.log(`artChoice read back: ${JSON.stringify(art)}`);
  console.log(ok ? `✓ NO 6 sticker ${NO6_ID} survived the draft round-trip` : `✗ sticker did not persist`);

  // 3. Clean up unless --keep was passed (used by the visual-QA snapshotter).
  if (!process.argv.includes("--keep")) {
    await fetch(`${BASE}/api/plans/${id}/cancel`, { method: "POST", headers }).catch(() => {});
  } else {
    console.log(`KEEP_ID=${id}`);
  }

  process.exit(ok ? 0 : 1);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
