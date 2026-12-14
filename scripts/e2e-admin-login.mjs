#!/usr/bin/env node
/**
 * E2E: admin bootstrap → first-run setup → MFA login → authenticated request.
 *
 * Proves the whole admin auth chain works against a running dev server:
 *   1. Login with the bootstrap secret → requiresSetup: true, session cookie.
 *   2. /api/setup/begin → a fresh TOTP secret + otpauth URI.
 *   3. /api/setup/complete → set a new password, enroll TOTP.
 *   4. Login again with the new password + a live TOTP code → 200.
 *   5. GET /api/approvals with the session cookie → 200 (authenticated).
 *
 * Credentials come from env (never argv/logs). The bootstrap secret is the
 * server's own PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD; the new password is generated
 * here and never printed.
 *
 * Usage:
 *   PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD=... node scripts/e2e-admin-login.mjs
 */
import { createHmac, randomBytes } from "node:crypto";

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

// ── Minimal TOTP (RFC 6238, SHA1, 6 digits, 30s) ────────────────────────────
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function base32Decode(s) {
  const clean = s.replace(/=+$/, "").replace(/\s/g, "").toUpperCase();
  let bits = 0;
  let acc = 0;
  const out = [];
  for (const ch of clean) {
    const idx = B32.indexOf(ch);
    if (idx === -1) continue;
    acc = (acc << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((acc >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}
function totpCode(secret, ts = Date.now()) {
  const counter = Math.floor(Math.floor(ts / 1000) / 30);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const h = createHmac("sha1", base32Decode(secret)).update(buf).digest();
  const off = h[h.length - 1] & 0x0f;
  const bin =
    ((h[off] & 0x7f) << 24) | ((h[off + 1] & 0xff) << 16) | ((h[off + 2] & 0xff) << 8) | (h[off + 3] & 0xff);
  return (bin % 1_000_000).toString().padStart(6, "0");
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

  // 2) Begin setup → TOTP secret (GET)
  const beginRes = await fetch(BASE + "/api/setup/begin", {
    method: "POST",
    headers: { cookie: cookie1 ?? "" },
  });
  const begin = { res: beginRes, json: await beginRes.json().catch(() => ({})) };
  check("setup/begin → 200", begin.res.status === 200, `status ${begin.res.status}`);
  const secret = begin.json.totpSecret;
  check("totp secret returned", typeof secret === "string" && secret.length >= 16);
  check("otpauth uri returned", typeof begin.json.otpauthUri === "string");

  // 3) Complete setup with a live code
  const code1 = totpCode(secret);
  const complete = await post(
    "/api/setup/complete",
    { newPassword: NEW_PASSWORD, totpSecret: secret, totpCode: code1 },
    cookie1,
  );
  check("setup/complete → 200", complete.res.status === 200, `status ${complete.res.status}`);

  // 4) Login with new password + TOTP
  const login2 = await post("/api/auth/login", {
    username: "Didevar_admin",
    password: NEW_PASSWORD,
    totp: totpCode(secret),
  });
  check("MFA login → 200", login2.res.status === 200, `status ${login2.res.status}`);
  check("requiresSetup now false", login2.json.requiresSetup === false);
  const cookie2 = cookieFrom(login2.res);
  check("session cookie issued after MFA", Boolean(cookie2));

  // 5) Authenticated request
  const approvals = await fetch(BASE + "/api/approvals", {
    headers: { cookie: cookie2 ?? "" },
  });
  check("authenticated /api/approvals → 200", approvals.status === 200, `status ${approvals.status}`);

  // 6) Replay protection: the same TOTP code must be rejected on a second login
  const replay = await post("/api/auth/login", {
    username: "Didevar_admin",
    password: NEW_PASSWORD,
    totp: code1,
  });
  check("replayed TOTP code rejected", replay.res.status === 401, `status ${replay.res.status}`);

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error("E2E crashed:", err?.message ?? err);
  process.exit(1);
});
