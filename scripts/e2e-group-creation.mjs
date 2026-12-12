/**
 * E2E: group creation with real OTP login (dev no-DB mode).
 *
 * Flow: request OTP → verify OTP (capture HttpOnly session cookie) →
 * create group → list groups → assert duplicate rejected → assert
 * unauthenticated access is 401.
 *
 * The dev OTP code is read from apps/web/.env.local and NEVER printed.
 * Run: node scripts/e2e-group-creation.mjs
 */
import { readFileSync } from "node:fs";

const BASE = process.env.E2E_BASE ?? "http://localhost:3000";
const PHONE = "+989121234567";

function readDevOtp() {
  const env = readFileSync(new URL("../apps/web/.env.local", import.meta.url), "utf8");
  const m = env.match(/^DEV_OTP_CODE=(.+)$/m);
  if (!m) throw new Error("DEV_OTP_CODE not set in apps/web/.env.local");
  return m[1].trim().replace(/^["']|["']$/g, "");
}

const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
}

async function main() {
  const otp = readDevOtp();

  // 1. Request OTP
  let r = await fetch(`${BASE}/api/auth/otp/request`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identifier: PHONE, channel: "sms" }),
  });
  check("request OTP", r.status === 200, `status ${r.status}`);

  // 2. Verify OTP → session cookie
  r = await fetch(`${BASE}/api/auth/otp/verify`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identifier: PHONE, otp }),
  });
  const setCookie = r.headers.get("set-cookie") ?? "";
  const cookie = setCookie.split(";")[0];
  check("verify OTP", r.status === 200 && cookie.length > 0, `status ${r.status}, cookie ${cookie ? "set" : "MISSING"}`);

  // 3. Unauthenticated create must be 401
  r = await fetch(`${BASE}/api/groups`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "بدون ورود", handle: "no-auth-group" }),
  });
  check("unauthenticated create → 401", r.status === 401, `status ${r.status}`);

  // 4. Create a group (with emblem)
  const handle = `e2e-${Date.now().toString(36)}`;
  r = await fetch(`${BASE}/api/groups`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({
      name: "رفقای تست E2E",
      handle,
      description: "گروه ساخته‌شده در تست خودکار",
      visibility: "public",
      joinPolicy: "open",
      artChoice: { kind: "sticker", id: 7, version: "v1" },
    }),
  });
  const created = await r.json().catch(() => ({}));
  check("create group → 201", r.status === 201 && created.id, `status ${r.status}, id ${created.id ?? "none"}`);
  check("handle canonicalized", created.handle === handle, `got "${created.handle}"`);

  // 5. List groups → the new one is present
  r = await fetch(`${BASE}/api/groups`, { headers: { cookie } });
  const list = await r.json().catch(() => ({ groups: [] }));
  const found = (list.groups ?? []).find((g) => g.id === created.id);
  check("list groups contains new group", Boolean(found), `${(list.groups ?? []).length} group(s)`);
  check("emblem persisted", found?.artChoice?.kind === "sticker" && found?.artChoice?.id === 7, JSON.stringify(found?.artChoice ?? null));

  // 6. Duplicate handle rejected
  r = await fetch(`${BASE}/api/groups`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ name: "تکراری", handle }),
  });
  const dup = await r.json().catch(() => ({}));
  check("duplicate handle → 422", r.status === 422 && dup.code === "VALIDATION_FAILED", `status ${r.status}, code ${dup.code ?? "none"}`);

  // 7. Invalid handle rejected
  r = await fetch(`${BASE}/api/groups`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ name: "نشانی کوتاه", handle: "ab" }),
  });
  check("too-short handle → 422", r.status === 422, `status ${r.status}`);

  const failed = results.filter((x) => !x.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length > 0) process.exit(1);
}

main().catch((err) => {
  console.error("E2E error:", err.message);
  process.exit(1);
});
