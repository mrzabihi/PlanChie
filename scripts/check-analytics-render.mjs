/**
 * Verify the authenticated /analytics page renders the real BI content:
 * the North Star, the range switch, trend charts, and the honest money state.
 *
 * Does the full bootstrap → setup → re-login flow (needs a freshly restarted
 * admin server). The bootstrap password is read from apps/admin/.env.local and
 * never printed.
 */
import { readFileSync } from "node:fs";
import { createHmac } from "node:crypto";

const BASE = process.env.E2E_ADMIN_BASE ?? "http://localhost:3001";

function readEnv(file, key) {
  const env = readFileSync(new URL(file, import.meta.url), "utf8");
  const m = env.match(new RegExp(`^${key}=(.+)$`, "m"));
  if (!m) throw new Error(`${key} not set in ${file}`);
  return m[1].trim().replace(/^["']|["']$/g, "");
}

function totp(secretBase32, at = Date.now()) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const ch of secretBase32.replace(/=+$/, "").toUpperCase()) {
    const idx = alphabet.indexOf(ch);
    if (idx < 0) continue;
    bits += idx.toString(2).padStart(5, "0");
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  const key = Buffer.from(bytes);
  const counter = Math.floor(at / 1000 / 30);
  const buf = Buffer.alloc(8);
  buf.writeUInt32BE(Math.floor(counter / 2 ** 32), 0);
  buf.writeUInt32BE(counter >>> 0, 4);
  const hmac = createHmac("sha1", key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0xf;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1_000_000).padStart(6, "0");
}

function cookieFrom(res, name) {
  const raw = res.headers.get("set-cookie") ?? "";
  for (const part of raw.split(/,(?=[^;]+=)/)) {
    const kv = part.split(";")[0].trim();
    if (kv.startsWith(`${name}=`)) return kv;
  }
  return null;
}

const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
}

async function main() {
  const bootstrapPassword = readEnv("../apps/admin/.env.local", "PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD");
  const USERNAME = "Didevar_admin";

  let r = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: USERNAME, password: bootstrapPassword }),
  });
  let session = cookieFrom(r, "planchie_admin_session");

  r = await fetch(`${BASE}/api/setup/begin`, { method: "POST", headers: { cookie: session } });
  const begin = await r.json();
  const NEW_PASSWORD = process.env.E2E_ADMIN_NEW_PASSWORD ?? "PlanChie-Admin-2026!";
  r = await fetch(`${BASE}/api/setup/complete`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: session },
    body: JSON.stringify({ newPassword: NEW_PASSWORD, totpSecret: begin.totpSecret, totpCode: totp(begin.totpSecret) }),
  });
  if (r.status !== 200) throw new Error(`setup failed ${r.status}`);

  r = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: USERNAME, password: NEW_PASSWORD, totp: totp(begin.totpSecret) }),
  });
  session = cookieFrom(r, "planchie_admin_session");
  if (!session) throw new Error("no session after re-login");

  r = await fetch(`${BASE}/analytics`, { headers: { cookie: session } });
  const html = await r.text();
  check("/analytics → 200", r.status === 200, `status ${r.status}`);
  check("renders the page title", html.includes("تحلیل و روند"), "title");
  check("renders the North Star section", html.includes("ستارهٔ شمالی"), "north star");
  check("renders the range switch", html.includes("range-switch") && html.includes("۷ روز"), "range switch");
  check("renders trend charts", html.includes("trend__bars"), "trend markup");
  check("renders the honest money state", html.includes("هنوز اندازه‌گیری نشده"), "money honest");
  check("renders the pipeline panel", html.includes("قیف وضعیت پلن‌ها"), "pipeline");
  check("does NOT fabricate a money number", !html.includes("درآمد کل"), "no fake revenue");

  const failed = results.filter((x) => !x.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length > 0) process.exit(1);
}

main().catch((err) => {
  console.error("check error:", err.message);
  process.exit(1);
});
