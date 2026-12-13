/**
 * E2E: notification channel preferences (owner-scoped).
 * Run: node scripts/e2e-notif-pref.mjs
 */
import { readFileSync } from "node:fs";

const BASE = process.env.E2E_WEB_BASE ?? "http://localhost:3000";
const PHONE = process.env.E2E_PHONE ?? "09121111001";

function readEnv(file, key) {
  const env = readFileSync(new URL(file, import.meta.url), "utf8");
  const m = env.match(new RegExp(`^${key}=(.+)$`, "m"));
  if (!m) throw new Error(`${key} not set`);
  return m[1].trim().replace(/^["']|["']$/g, "");
}

async function login() {
  const code = readEnv("../apps/web/.env.local", "DEV_OTP_CODE");
  await fetch(`${BASE}/api/auth/otp/request`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identifier: PHONE, channel: "sms" }),
  });
  const v = await fetch(`${BASE}/api/auth/otp/verify`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identifier: PHONE, otp: code }),
  });
  const cookie = (v.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
  if (!cookie) throw new Error("no session cookie");
  return cookie;
}

let pass = 0;
let fail = 0;
const check = (n, c, d = "") => {
  if (c) {
    pass++;
    console.log(`  ✓ ${n}`);
  } else {
    fail++;
    console.log(`  ✗ ${n} ${d}`);
  }
};

const cookie = await login();
const g = await fetch(`${BASE}/api/notifications/preferences`, { headers: { cookie } });
const gj = await g.json();
check("GET preferences → 200", g.status === 200, `status ${g.status}`);
check(
  "has push/email/sms booleans",
  typeof gj.preference?.pushEnabled === "boolean" &&
    typeof gj.preference?.emailEnabled === "boolean" &&
    typeof gj.preference?.smsEnabled === "boolean",
);
const p = await fetch(`${BASE}/api/notifications/preferences`, {
  method: "PATCH",
  headers: { cookie, "content-type": "application/json" },
  body: JSON.stringify({ pushEnabled: true }),
});
const pj = await p.json();
check("PATCH push=true → 200", p.status === 200, `status ${p.status}`);
check("push persisted true", pj.preference?.pushEnabled === true);
const anon = await fetch(`${BASE}/api/notifications/preferences`);
check("no cookie → 401", anon.status === 401, `status ${anon.status}`);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
