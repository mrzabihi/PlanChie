/**
 * Visual-QA snapshotter for the admin panel.
 *
 * Performs the real bootstrap → setup → login flow IN MEMORY (the bootstrap
 * password is read from apps/admin/.env.local and the TOTP secret is generated
 * and used here; neither is ever printed or written to disk). It then fetches
 * each panel page's real server-rendered HTML, inlines the real stylesheet,
 * strips <script> tags (so the static snapshot does not try to hydrate), and
 * writes a secret-free .html file per route for visual inspection.
 *
 * Output: /tmp/admin-snap/<route>.html  (no credentials, no session cookie)
 * Run:    node scripts/snapshot-admin.mjs
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHmac } from "node:crypto";

const BASE = process.env.E2E_ADMIN_BASE ?? "http://localhost:3001";
const OUT = process.env.SNAP_OUT ?? "/tmp/admin-snap";

/**
 * This script runs the DESTRUCTIVE first-run setup flow (it replaces the
 * password hash and enrolls a throwaway TOTP secret). Against the shared dev
 * store that silently locks the operator out — the 2026-12-15 incident.
 *
 * Guard: refuse to run unless the admin server was started with an isolated
 * store file (`PLANCHIE_ADMIN_DEV_STORE`). The server must be launched as:
 *
 *   PLANCHIE_ADMIN_DEV_STORE=.planchie-admin-qa.json pnpm admin:dev
 *
 * and this script must point at the same file so it can detect the fresh
 * account. If the variable is absent we abort before touching anything.
 */
const QA_STORE = process.env.PLANCHIE_ADMIN_DEV_STORE;
if (!QA_STORE || QA_STORE === ".planchie-admin-dev.json") {
  console.error(
    "Refusing to run: this script performs first-run setup and would overwrite\n" +
      "the real admin credentials. Start the admin server with an isolated store:\n\n" +
      "  PLANCHIE_ADMIN_DEV_STORE=.planchie-admin-qa.json pnpm admin:dev\n\n" +
      "then re-run this script with the same PLANCHIE_ADMIN_DEV_STORE set.",
  );
  process.exit(2);
}

function readEnv(file, key) {
  const env = readFileSync(new URL(file, import.meta.url), "utf8");
  const m = env.match(new RegExp(`^${key}=(.+)$`, "m"));
  if (!m) throw new Error(`${key} not set`);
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
  return String(code % 1000000).padStart(6, "0");
}

const ROUTES = [
  "dashboard",
  "analytics",
  "users",
  "plans",
  "groups",
  "invitations",
  "calendar",
  "passports",
  "reputation",
  "operations",
  "tickets",
  "staff",
  "roles",
  "settings",
  "settings/security",
  "integrations",
  "faq",
  "approvals",
  "audit",
  "finance",
];

async function main() {
  const boot = readEnv("../apps/admin/.env.local", "PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD");
  // Local test fixture only — override with E2E_ADMIN_NEW_PASSWORD if desired.
  const NEW_PASSWORD = process.env.E2E_ADMIN_NEW_PASSWORD ?? "PlanChie-Admin-2026!";

  let r = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "Didevar_admin", password: boot }),
  });
  let j = await r.json();
  if (!j.requiresSetup) {
    console.error("Account already set up — restart the admin server first.");
    process.exit(2);
  }
  const setupCookie = (r.headers.get("set-cookie") ?? "").split(";")[0];

  r = await fetch(`${BASE}/api/setup/begin`, { method: "POST", headers: { cookie: setupCookie } });
  const begin = await r.json();
  const secret = begin.totpSecret;

  r = await fetch(`${BASE}/api/setup/complete`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: setupCookie },
    body: JSON.stringify({ newPassword: NEW_PASSWORD, totpSecret: secret, totpCode: totp(secret) }),
  });
  if (r.status !== 200) {
    console.error("setup failed", r.status);
    process.exit(3);
  }

  r = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "Didevar_admin", password: NEW_PASSWORD, totp: totp(secret) }),
  });
  if (r.status !== 200) {
    console.error("login failed", r.status);
    process.exit(4);
  }
  const session = (r.headers.get("set-cookie") ?? "").split(";")[0];

  mkdirSync(OUT, { recursive: true });

  for (const route of ROUTES) {
    const res = await fetch(`${BASE}/${route}`, { headers: { cookie: session } });
    let html = await res.text();

    // Inline every stylesheet so the snapshot renders with the real CSS.
    const links = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"[^>]*>/g)];
    for (const [, href] of links) {
      const cssUrl = href.startsWith("http") ? href : `${BASE}${href}`;
      try {
        const css = await (await fetch(cssUrl)).text();
        html = html.replace(
          new RegExp(`<link[^>]+href="${href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"[^>]*>`),
          `<style>${css}</style>`,
        );
      } catch {
        /* leave the link if the CSS cannot be fetched */
      }
    }

    // Strip scripts so the static snapshot does not attempt to hydrate.
    html = html.replace(/<script\b[\s\S]*?<\/script>/g, "");

    const file = `${OUT}/${route.replace(/\//g, "_")}.html`;
    writeFileSync(file, html);
    console.log(`${res.status}  ${route}  → ${file}`);
  }
}

main().catch((e) => {
  console.error("snapshot error:", e.message);
  process.exit(1);
});
