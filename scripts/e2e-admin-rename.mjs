/**
 * E2E: admin-initiated username rename (password-only admin auth).
 *
 * Requires a FRESH admin server (dev store is in-memory; the bootstrap account
 * must be in its un-set-up state). Restart `pnpm admin:dev` before running.
 *
 * Flow:
 *  1. bootstrap login → requiresSetup
 *  2. complete setup with a new password (no TOTP)
 *  3. re-login with password alone → session
 *  4. read a real platform userId via the service-token bridge
 *  5. rename with a missing reason → 422
 *  6. rename with a valid reason → 200, before/after returned
 *  7. verify the handle changed via the bridge
 *  8. rename to a taken handle → 409
 *
 * Run: node scripts/e2e-admin-rename.mjs
 */
import { readFileSync } from "node:fs";

const ADMIN = process.env.E2E_ADMIN_BASE ?? "http://localhost:3001";
const PLATFORM = process.env.E2E_WEB_BASE ?? "http://localhost:3000";

function readEnv(file, key) {
  const env = readFileSync(new URL(file, import.meta.url), "utf8");
  const m = env.match(new RegExp(`^${key}=(.+)$`, "m"));
  if (!m) throw new Error(`${key} not set`);
  return m[1].trim().replace(/^["']|["']$/g, "");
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

  // 2. setup (password only)
  r = await fetch(`${ADMIN}/api/setup/complete`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: setupCookie },
    body: JSON.stringify({ newPassword: NEW_PASSWORD }),
  });
  check("setup complete → 200", r.status === 200, `status ${r.status}`);

  // 3. re-login with password alone
  r = await fetch(`${ADMIN}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "Didevar_admin", password: NEW_PASSWORD }),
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

  // 5. missing reason → 422
  r = await fetch(`${ADMIN}/api/users/rename`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: session },
    body: JSON.stringify({ userId: target.id, newUsername: newHandle }),
  });
  check("rename without reason → 422", r.status === 422, `status ${r.status}`);

  // 6. valid rename → 200
  r = await fetch(`${ADMIN}/api/users/rename`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: session },
    body: JSON.stringify({ userId: target.id, newUsername: newHandle, reason: "تست خودکار" }),
  });
  const renamed = await r.json().catch(() => ({}));
  check("rename → 200", r.status === 200, `status ${r.status} ${JSON.stringify(renamed)}`);
  check("response reports the new handle", renamed.after === newHandle, `after=${renamed.after}`);

  // 7. verify via bridge
  r = await fetch(`${PLATFORM}/api/internal/admin/users`, {
    headers: { authorization: `Bearer ${token}` },
  });
  const after = await r.json();
  const row = (after.rows ?? []).find((u) => u.id === target.id);
  check("handle persisted in the platform", row?.handle === newHandle, `handle=${row?.handle}`);

  // 8. taken handle → 409 (rename target to another user's handle)
  const other = (after.rows ?? []).find((u) => u.id !== target.id && u.handle);
  if (other) {
    r = await fetch(`${ADMIN}/api/users/rename`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: session },
      body: JSON.stringify({ userId: target.id, newUsername: other.handle, reason: "تست خودکار" }),
    });
    check("rename to a taken handle → 409", r.status === 409, `status ${r.status}`);
  } else {
    console.log("  · skipped taken-handle check (no second handle)");
  }

  finish();
}

function finish() {
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error("e2e error:", e.message);
  process.exit(1);
});
