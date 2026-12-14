/**
 * E2E: admin-initiated username rename with MFA step-up.
 *
 * Requires a FRESH admin server (dev store is in-memory; the bootstrap account
 * must be in its un-set-up state so this script can derive the TOTP secret).
 * Restart `pnpm admin:dev` before running.
 *
 * Flow:
 *  1. bootstrap login → requiresSetup
 *  2. begin + complete setup (derive TOTP secret in memory, never printed)
 *  3. re-login with password + TOTP → session
 *  4. read a real platform userId via the service-token bridge
 *  5. rename WITHOUT totp → 403 STEP_UP_FAILED
 *  6. rename with a WRONG totp → 403 STEP_UP_FAILED
 *  7. rename with a valid totp → 200, before/after returned
 *  8. verify the handle changed via the bridge
 *  9. rename to a taken handle → 409
 *
 * Run: node scripts/e2e-admin-rename.mjs
 */
import { readFileSync } from "node:fs";
import { createHmac } from "node:crypto";

const ADMIN = process.env.E2E_ADMIN_BASE ?? "http://localhost:3001";
const PLATFORM = process.env.E2E_WEB_BASE ?? "http://localhost:3000";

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

async function main() {
  const boot = readEnv("../apps/admin/.env.local", "PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD");
  const NEW_PASSWORD = process.env.E2E_ADMIN_NEW_PASSWORD ?? "PlanChie-Admin-2026!";
  const token = readEnv("../apps/web/.env.local", "ADMIN_SERVICE_TOKEN");

  // 1. bootstrap login
  let r = await fetch(`${ADMIN}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "Didevar_admin", password: boot }),
  });
  let j = await r.json();
  if (!j.requiresSetup) {
    console.error("Admin already set up — restart the admin server first.");
    process.exit(2);
  }
  const setupCookie = (r.headers.get("set-cookie") ?? "").split(";")[0];

  // 2. setup
  r = await fetch(`${ADMIN}/api/setup/begin`, { method: "POST", headers: { cookie: setupCookie } });
  const begin = await r.json();
  const secret = begin.totpSecret;
  r = await fetch(`${ADMIN}/api/setup/complete`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: setupCookie },
    body: JSON.stringify({ newPassword: NEW_PASSWORD, totpSecret: secret, totpCode: totp(secret) }),
  });
  check("setup complete → 200", r.status === 200, `status ${r.status}`);

  // 3. re-login
  r = await fetch(`${ADMIN}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "Didevar_admin", password: NEW_PASSWORD, totp: totp(secret) }),
  });
  check("re-login → 200", r.status === 200, `status ${r.status}`);
  const session = (r.headers.get("set-cookie") ?? "").split(";")[0];

  // 4. a real platform user via the bridge
  r = await fetch(`${PLATFORM}/api/internal/admin/users`, {
    headers: { authorization: `Bearer ${token}` },
  });
  const users = await r.json();
  const target = (users.rows ?? []).find((u) => u.status === "active");
  check("bridge returns a target user", Boolean(target), "no active user");
  if (!target) return finish();

  const newHandle = `e2e_rename_${Date.now().toString(36)}`;

  // 5. no totp → 403
  r = await fetch(`${ADMIN}/api/users/rename`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: session },
    body: JSON.stringify({ userId: target.id, newUsername: newHandle, reason: "تست خودکار" }),
  });
  check("rename without totp → 422/403", r.status === 422 || r.status === 403, `status ${r.status}`);

  // 6. wrong totp → 403
  r = await fetch(`${ADMIN}/api/users/rename`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: session },
    body: JSON.stringify({ userId: target.id, newUsername: newHandle, reason: "تست خودکار", totp: "000000" }),
  });
  check("rename with wrong totp → 403", r.status === 403, `status ${r.status}`);

  // 7. valid totp → 200. Login already consumed the current 30s step (single-use
  // replay guard), so wait for the next window — this is the real-world flow.
  await waitForNextTotpStep();
  r = await fetch(`${ADMIN}/api/users/rename`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: session },
    body: JSON.stringify({ userId: target.id, newUsername: newHandle, reason: "تست خودکار", totp: totp(secret) }),
  });
  const renamed = await r.json().catch(() => ({}));
  check("rename with valid totp → 200", r.status === 200, `status ${r.status} ${JSON.stringify(renamed)}`);
  check("response reports the new handle", renamed.after === newHandle, `after=${renamed.after}`);

  // 8. verify via bridge
  r = await fetch(`${PLATFORM}/api/internal/admin/users`, {
    headers: { authorization: `Bearer ${token}` },
  });
  const after = await r.json();
  const row = (after.rows ?? []).find((u) => u.id === target.id);
  check("handle persisted in the platform", row?.handle === newHandle, `handle=${row?.handle}`);

  // 9. taken handle → 409 (rename target to another user's handle)
  const other = (after.rows ?? []).find((u) => u.id !== target.id && u.handle);
  if (other) {
    r = await fetch(`${ADMIN}/api/users/rename`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: session },
      body: JSON.stringify({ userId: target.id, newUsername: other.handle, reason: "تست خودکار", totp: totp(secret) }),
    });
    check("rename to a taken handle → 409", r.status === 409, `status ${r.status}`);
  } else {
    console.log("  · skipped taken-handle check (no second handle)");
  }

  finish();
}

/** Sleep until the next 30s TOTP window so a fresh, unused code is available. */
async function waitForNextTotpStep() {
  const msIntoStep = Date.now() % 30_000;
  const wait = 30_000 - msIntoStep + 500;
  await new Promise((res) => setTimeout(res, wait));
}

function finish() {
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error("e2e error:", e.message);
  process.exit(1);
});
