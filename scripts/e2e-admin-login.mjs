#!/usr/bin/env node
/**
 * E2E: admin bootstrap → first-run setup → password-only login → authenticated request.
 *
 * Proves the whole admin auth chain works against a running dev server:
 *   1. Login with the bootstrap secret → requiresSetup: true, session cookie.
 *   2. /api/setup/complete → set a new password (no TOTP / Google Authenticator).
 *   3. Login again with the new password alone → 200.
 *   4. GET /api/approvals with the session cookie → 200 (authenticated).
 *   5. A wrong password is rejected with the credentials message.
 *
 * Credentials come from env (never argv/logs). The bootstrap secret is the
 * server's own PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD; the new password is generated
 * here and never printed.
 *
 * Usage:
 *   PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD=... node scripts/e2e-admin-login.mjs
 */
import { randomBytes } from "node:crypto";

const BASE = process.env.ADMIN_BASE_URL ?? "http://localhost:3001";
const BOOTSTRAP_PASSWORD = process.env.PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD;
if (!BOOTSTRAP_PASSWORD) {
  console.error("PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD is required");
  process.exit(2);
}

const NEW_PASSWORD = "E2e-" + randomBytes(12).toString("base64url"); // never printed

let pass = 0;
let fail = 0;
function check(name, ok, detail = "") {
  if (ok) {
    pass += 1;
    console.log(`  ✓ ${name}`);
  } else {
    fail += 1;
    console.log(`  ✗ ${name}${detail ? " — " + detail : ""}`);
  }
}

function cookieFrom(res) {
  const raw = res.headers.get("set-cookie");
  if (!raw) return null;
  return raw.split(";")[0];
}

async function post(path, body, cookie) {
  const headers = { "content-type": "application/json", origin: BASE };
  if (cookie) headers.cookie = cookie;
  const res = await fetch(BASE + path, { method: "POST", headers, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  return { res, json };
}

async function main() {
  console.log("Admin auth E2E\n");

  // 1) Bootstrap login
  const login1 = await post("/api/auth/login", {
    username: "Didevar_admin",
    password: BOOTSTRAP_PASSWORD,
  });
  check("bootstrap login → 200", login1.res.status === 200, `status ${login1.res.status}`);
  check("requiresSetup is true", login1.json.requiresSetup === true);
  const cookie1 = cookieFrom(login1.res);
  check("session cookie issued", Boolean(cookie1));

  // 2) Complete setup with a new password only (no MFA)
  const complete = await post("/api/setup/complete", { newPassword: NEW_PASSWORD }, cookie1);
  check("setup/complete → 200", complete.res.status === 200, `status ${complete.res.status}`);

  // 3) Login with the new password alone
  const login2 = await post("/api/auth/login", {
    username: "Didevar_admin",
    password: NEW_PASSWORD,
  });
  check("password-only login → 200", login2.res.status === 200, `status ${login2.res.status}`);
  check("requiresSetup now false", login2.json.requiresSetup === false);
  const cookie2 = cookieFrom(login2.res);
  check("session cookie issued after login", Boolean(cookie2));

  // 4) Authenticated request
  const approvals = await fetch(BASE + "/api/approvals", {
    headers: { cookie: cookie2 ?? "" },
  });
  check("authenticated /api/approvals → 200", approvals.status === 200, `status ${approvals.status}`);

  // 5) Wrong password is rejected with the credentials message
  const wrong = await post("/api/auth/login", {
    username: "Didevar_admin",
    password: "definitely-not-the-password",
  });
  check("wrong password rejected", wrong.res.status === 401, `status ${wrong.res.status}`);
  check(
    "wrong password message names credentials",
    wrong.json.message_fa === "نام کاربری یا رمز عبور درست نیست",
    String(wrong.json.message_fa ?? ""),
  );

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error("E2E crashed:", err?.message ?? err);
  process.exit(1);
});
