/**
 * E2E: admin control center — login, forced setup (password + TOTP), and the
 * authenticated panel shell.
 *
 * Covers:
 *  1. login with the bootstrap password → 200, requiresSetup:true
 *  2. /dashboard without a session → redirect to /login
 *  3. begin setup → returns a TOTP secret + otpauth URI
 *  4. complete setup with a valid TOTP code → 200 (session revoked)
 *  5. re-login with the new password + TOTP → 200, requiresSetup:false
 *  6. /dashboard with the session → 200 and renders the sidebar + KPIs
 *  7. the internal bridge is reachable (overview returns real counts)
 *
 * The bootstrap password is read from apps/admin/.env.local and NEVER printed.
 * Run: node scripts/e2e-admin.mjs
 */
import { readFileSync } from "node:fs";
import { createHmac } from "node:crypto";

const BASE = process.env.E2E_ADMIN_BASE ?? "http://localhost:3001";
const PLATFORM = process.env.E2E_BASE ?? "http://localhost:3000";

/**
 * This suite runs the DESTRUCTIVE first-run setup flow (replaces the password
 * hash, enrolls a throwaway TOTP secret). Against the shared dev store that
 * locks the operator out — the 2026-12-15 incident. Require an isolated store:
 *
 *   PLANCHIE_ADMIN_DEV_STORE=.planchie-admin-qa.json pnpm admin:dev
 *   PLANCHIE_ADMIN_DEV_STORE=.planchie-admin-qa.json node scripts/e2e-admin.mjs
 */
const QA_STORE = process.env.PLANCHIE_ADMIN_DEV_STORE;
if (!QA_STORE || QA_STORE === ".planchie-admin-dev.json") {
  console.error(
    "Refusing to run: this suite performs first-run setup and would overwrite\n" +
      "the real admin credentials. Start the admin server with an isolated store:\n\n" +
      "  PLANCHIE_ADMIN_DEV_STORE=.planchie-admin-qa.json pnpm admin:dev\n\n" +
      "then re-run this suite with the same PLANCHIE_ADMIN_DEV_STORE set.",
  );
  process.exit(2);
}

function readEnv(file, key) {
  const env = readFileSync(new URL(file, import.meta.url), "utf8");
  const m = env.match(new RegExp(`^${key}=(.+)$`, "m"));
  if (!m) throw new Error(`${key} not set in ${file}`);
  return m[1].trim().replace(/^["']|["']$/g, "");
}

const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
}

/** RFC 6238 TOTP (SHA-1, 6 digits, 30s) — matches the core implementation. */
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

const SESSION_COOKIE = "planchie_admin_session";

async function main() {
  const bootstrapPassword = readEnv("../apps/admin/.env.local", "PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD");
  const USERNAME = "Didevar_admin";

  // 1. Login with the bootstrap password
  let r = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: USERNAME, password: bootstrapPassword }),
  });
  const login = await r.json().catch(() => ({}));
  check("bootstrap login → 200", r.status === 200, `status ${r.status}`);
  check("login requires setup", login.requiresSetup === true, `requiresSetup=${login.requiresSetup}`);
  let session = cookieFrom(r, SESSION_COOKIE);
  check("login sets session cookie", Boolean(session), session ? "set" : "MISSING");

  // 2. /dashboard without a session → redirect
  r = await fetch(`${BASE}/dashboard`, { redirect: "manual" });
  check("/dashboard without session → redirect", r.status === 307 || r.status === 302, `status ${r.status}`);

  // 3. Begin setup → TOTP secret
  r = await fetch(`${BASE}/api/setup/begin`, { method: "POST", headers: { cookie: session } });
  const begin = await r.json().catch(() => ({}));
  check("begin setup → 200", r.status === 200, `status ${r.status}`);
  check("setup returns a TOTP secret", typeof begin.totpSecret === "string" && begin.totpSecret.length >= 16, `secret len ${begin.totpSecret?.length ?? 0}`);
  check("setup returns an otpauth URI", typeof begin.otpauthUri === "string" && begin.otpauthUri.startsWith("otpauth://"), begin.otpauthUri ? "present" : "missing");

  // 4. Complete setup with a valid TOTP code
  // Local test fixture only — override with E2E_ADMIN_NEW_PASSWORD if desired.
  const NEW_PASSWORD = process.env.E2E_ADMIN_NEW_PASSWORD ?? "PlanChie-Admin-2026!";
  const code = totp(begin.totpSecret);
  r = await fetch(`${BASE}/api/setup/complete`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: session },
    body: JSON.stringify({ newPassword: NEW_PASSWORD, totpSecret: begin.totpSecret, totpCode: code }),
  });
  check("complete setup → 200", r.status === 200, `status ${r.status}`);

  // 5. Re-login with the new password + TOTP
  r = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: USERNAME, password: NEW_PASSWORD, totp: totp(begin.totpSecret) }),
  });
  const relogin = await r.json().catch(() => ({}));
  check("re-login with password + TOTP → 200", r.status === 200, `status ${r.status}`);
  check("re-login requiresSetup:false", relogin.requiresSetup === false, `requiresSetup=${relogin.requiresSetup}`);
  session = cookieFrom(r, SESSION_COOKIE);
  check("re-login sets session cookie", Boolean(session), session ? "set" : "MISSING");

  // 6. /dashboard with the session → 200 and the shell renders
  r = await fetch(`${BASE}/dashboard`, { headers: { cookie: session } });
  const html = await r.text();
  check("/dashboard with session → 200", r.status === 200, `status ${r.status}`);
  check("dashboard renders the sidebar", html.includes("sidebar__nav") || html.includes("ناوبری پنل ادمین"), "sidebar markup");
  check("dashboard renders KPI cards", html.includes("kpi-card"), "kpi markup");
  check("dashboard renders the executive title", html.includes("داشبورد اجرایی"), "title");

  // 6b. Every module route renders with the session
  const ROUTES = [
    ['/analytics', 'تحلیل و روند'],
    ['/users', 'کاربران'],
    ['/plans', 'پلن‌ها'],
    ['/groups', 'گروه‌ها'],
    ['/invitations', 'دعوت‌نامه‌ها'],
    ['/calendar', 'تقویم پلن‌ها'],
    ['/passports', 'گذرنامه'],
    ['/reputation', 'اعتبار و امتیازها'],
    ['/operations', 'مرکز عملیات'],
    ['/tickets', 'تیکت‌های پشتیبانی'],
    ['/staff', 'کارکنان و نقش‌ها'],
    ['/roles', 'ماتریس دسترسی'],
    ['/settings', 'تنظیمات'],
    ['/settings/security', 'تنظیمات امنیتی'],
    ['/integrations', 'اتصالات و کلیدها'],
    ['/faq', 'مدیریت پرسش‌ها'],
  ];
  for (const [route, title] of ROUTES) {
    r = await fetch(`${BASE}${route}`, { headers: { cookie: session } });
    const body = await r.text();
    check(`route ${route} → 200`, r.status === 200, `status ${r.status}`);
    check(`route ${route} renders title`, body.includes(title), title);
  }

  // 7. The internal bridge returns real counts
  const token = readEnv("../apps/web/.env.local", "ADMIN_SERVICE_TOKEN");
  r = await fetch(`${PLATFORM}/api/internal/admin/overview`, {
    headers: { authorization: `Bearer ${token}` },
  });
  const overview = await r.json().catch(() => ({}));
  check("internal bridge overview → 200", r.status === 200, `status ${r.status}`);
  check("bridge returns a KPI object", typeof overview.kpis === "object" && overview.kpis !== null, "kpis present");
  check("bridge reports devMode", overview.devMode === true, `devMode=${overview.devMode}`);

  // 8. The bridge rejects a missing token
  r = await fetch(`${PLATFORM}/api/internal/admin/overview`);
  check("bridge rejects missing token → 401", r.status === 401, `status ${r.status}`);

  // 8b. BI bridge (task #28): time-series snapshot with the requested window
  r = await fetch(`${PLATFORM}/api/internal/admin/bi?days=7`, {
    headers: { authorization: `Bearer ${token}` },
  });
  const bi = await r.json().catch(() => ({}));
  check("BI bridge → 200", r.status === 200, `status ${r.status}`);
  check("BI bridge returns 7 daily buckets", Array.isArray(bi.series) && bi.series.length === 7, `${bi.series?.length ?? 0} buckets`);
  check("BI bridge reports the range", bi.range?.days === 7, `days=${bi.range?.days}`);
  check("BI bridge exposes the North Star", typeof bi.northStar?.value === "number", `value=${bi.northStar?.value}`);
  check("BI bridge marks money as not instrumented", bi.money?.instrumented === false, `instrumented=${bi.money?.instrumented}`);
  check("BI bridge returns pipeline stages", Array.isArray(bi.pipeline) && bi.pipeline.length > 0, `${bi.pipeline?.length ?? 0} stages`);

  r = await fetch(`${PLATFORM}/api/internal/admin/bi?days=7`);
  check("BI bridge rejects missing token → 401", r.status === 401, `status ${r.status}`);

  // 9. Exports — CSV (UTF-8 BOM) and XLSX (ZIP), permission-checked
  r = await fetch(`${BASE}/api/export/users?format=csv`, { headers: { cookie: session } });
  const csvBytes = Buffer.from(await r.arrayBuffer());
  check("CSV export → 200", r.status === 200, `status ${r.status}`);
  check("CSV export has a UTF-8 BOM", csvBytes[0] === 0xef && csvBytes[1] === 0xbb && csvBytes[2] === 0xbf, "BOM");
  check("CSV export is text/csv", (r.headers.get("content-type") ?? "").includes("text/csv"), r.headers.get("content-type") ?? "");

  r = await fetch(`${BASE}/api/export/plans?format=xlsx`, { headers: { cookie: session } });
  const xlsxBytes = Buffer.from(await r.arrayBuffer());
  check("XLSX export → 200", r.status === 200, `status ${r.status}`);
  check("XLSX export is a ZIP", xlsxBytes.readUInt32LE(0) === 0x04034b50, "PK signature");

  r = await fetch(`${BASE}/api/export/users?format=csv`);
  check("export without session → 401", r.status === 401, `status ${r.status}`);

  r = await fetch(`${BASE}/api/export/does-not-exist?format=csv`, { headers: { cookie: session } });
  check("export unknown resource → 404", r.status === 404, `status ${r.status}`);

  // 10. Admin IAM (task #27): provision from an existing platform user + matrix
  // The bridge lists real platform users; pick one that is not yet an admin.
  r = await fetch(`${PLATFORM}/api/internal/admin/users`, {
    headers: { authorization: `Bearer ${token}` },
  });
  const usersPayload = await r.json().catch(() => ({ rows: [] }));
  const candidateUser = (usersPayload.rows ?? []).find((u) => u.status !== "deleted");

  // 10a. Candidates endpoint requires a session
  r = await fetch(`${BASE}/api/staff/candidates?q=`);
  check("candidates without session → 401", r.status === 401, `status ${r.status}`);

  // 10b. Candidates endpoint returns real platform users through the bridge
  r = await fetch(`${BASE}/api/staff/candidates?q=`, { headers: { cookie: session } });
  const cand = await r.json().catch(() => ({ rows: [] }));
  check("candidates with session → 200", r.status === 200, `status ${r.status}`);
  check(
    "candidates returns bridge-backed rows",
    Array.isArray(cand.rows) && cand.rows.length > 0,
    `${cand.rows?.length ?? 0} rows`,
  );

  // 10c. Provision requires a session
  r = await fetch(`${BASE}/api/staff/provision`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ userId: "x", username: "x" }),
  });
  check("provision without session → 401", r.status === 401, `status ${r.status}`);

  // 10d. Provision a real user → invited admin + one-time credential
  let provisionedId = null;
  if (candidateUser) {
    const uname = `e2e_admin_${Date.now().toString(36)}`;
    r = await fetch(`${BASE}/api/staff/provision`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: session },
      body: JSON.stringify({ userId: candidateUser.id, username: uname, roles: ["viewer"] }),
    });
    const prov = await r.json().catch(() => ({}));
    check("provision existing user → 200", r.status === 200, `status ${r.status}`);
    check("provision returns an invited admin", prov.admin?.status === "invited", `status=${prov.admin?.status}`);
    check(
      "provision returns a one-time credential",
      typeof prov.temporaryCredential === "string" && prov.temporaryCredential.startsWith("PC-"),
      prov.temporaryCredential ? "present" : "MISSING",
    );
    provisionedId = prov.admin?.id ?? null;

    // 10e. Provisioning the same user again → 409 (one admin per user)
    r = await fetch(`${BASE}/api/staff/provision`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: session },
      body: JSON.stringify({ userId: candidateUser.id, username: `${uname}_b`, roles: ["viewer"] }),
    });
    check("provision same user twice → 409", r.status === 409, `status ${r.status}`);
  } else {
    check("provision existing user → 200", false, "no platform user available to provision");
  }

  // 10f. Permission matrix: grant one permission to the provisioned admin
  if (provisionedId) {
    r = await fetch(`${BASE}/api/staff/${provisionedId}/permissions`, {
      method: "PUT",
      headers: { "content-type": "application/json", cookie: session },
      body: JSON.stringify({ overrides: [{ permissionKey: "admin.plan.moderate", granted: true }] }),
    });
    const perm = await r.json().catch(() => ({}));
    check("permission matrix update → 200", r.status === 200, `status ${r.status}`);
    check(
      "permission matrix persists the override",
      Array.isArray(perm.overrides) && perm.overrides.some((o) => o.permissionKey === "admin.plan.moderate"),
      `${perm.overrides?.length ?? 0} overrides`,
    );

    // 10g. Unknown permission key → 422
    r = await fetch(`${BASE}/api/staff/${provisionedId}/permissions`, {
      method: "PUT",
      headers: { "content-type": "application/json", cookie: session },
      body: JSON.stringify({ overrides: [{ permissionKey: "admin.bogus.key", granted: true }] }),
    });
    check("permission matrix rejects unknown key → 422", r.status === 422, `status ${r.status}`);

    // 10h. The staff directory now lists the provisioned admin
    r = await fetch(`${BASE}/api/staff`, { headers: { cookie: session } });
    const staff = await r.json().catch(() => ({ rows: [] }));
    check(
      "staff directory lists the provisioned admin",
      (staff.rows ?? []).some((a) => a.id === provisionedId),
      `${staff.rows?.length ?? 0} admins`,
    );
  }

  const failed = results.filter((x) => !x.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length > 0) process.exit(1);
}

main().catch((err) => {
  console.error("E2E error:", err.message);
  process.exit(1);
});
