/**
 * E2E: invitation cards (JTBD J2) with real OTP login.
 *
 * Covers the invite security contract:
 *  1. unauthenticated create → 401
 *  2. create a password-locked invite → 201 (id is un-guessable)
 *  3. public shell leaks NO private data (title/location/cover/time)
 *  4. authorized read without grant → 403
 *  5. unlock with WRONG password → 401/403, no grant
 *  6. unlock with correct password → 200 + HttpOnly grant cookie
 *  7. authorized read WITH grant → 200 and reveals the title
 *  8. grant is scoped: it does not unlock a DIFFERENT invite
 *  9. open (no-password) invite unlocks without a password
 * 10. cancelled invite → shell reports cancelled, unlock refused
 * 11. maxUses=1 → second unlock refused (exhausted)
 * 12. rate limit: 5 wrong attempts then a correct one is refused
 *
 * The dev OTP code is read from apps/web/.env.local and NEVER printed.
 * Run: node scripts/e2e-invite.mjs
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

async function login(phone = PHONE) {
  const otp = readDevOtp();
  let r = await fetch(`${BASE}/api/auth/otp/request`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identifier: phone, channel: "sms" }),
  });
  if (r.status !== 200) throw new Error(`request OTP failed: ${r.status}`);
  r = await fetch(`${BASE}/api/auth/otp/verify`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identifier: phone, otp }),
  });
  const cookie = (r.headers.get("set-cookie") ?? "").split(";")[0];
  if (r.status !== 200 || !cookie) throw new Error(`verify OTP failed: ${r.status}`);
  return cookie;
}

/** The seeded admin account (magazine demo seed) — role "admin". */
const ADMIN_PHONE = "+989121111002";

/** Extract a named cookie from a Set-Cookie header. */
function cookieFrom(res, name) {
  const raw = res.headers.get("set-cookie") ?? "";
  for (const part of raw.split(/,(?=[^;]+=)/)) {
    const kv = part.split(";")[0].trim();
    if (kv.startsWith(`${name}=`)) return kv;
  }
  return null;
}

async function createInvite(sessionCookie, body) {
  const r = await fetch(`${BASE}/api/invites`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: sessionCookie },
    body: JSON.stringify(body),
  });
  return { status: r.status, data: await r.json().catch(() => ({})) };
}

async function main() {
  const session = await login();
  check("login (OTP)", Boolean(session));

  // 1. Unauthenticated create → 401
  let r = await fetch(`${BASE}/api/invites`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ planId: "x", title: "بدون ورود" }),
  });
  check("unauthenticated create → 401", r.status === 401, `status ${r.status}`);

  // 2. Create a password-locked invite
  const PASSWORD = "secret-1234";
  const created = await createInvite(session, {
    planId: "devplan_e2e_invite",
    title: "شب شعر خصوصی",
    teaser: "یه دعوت منتظرته",
    password: PASSWORD,
    locationSummary: "تهران، انقلاب",
    startAt: Date.now() + 864e5,
  });
  const inviteId = created.data.id;
  check("create locked invite → 201", created.status === 201 && Boolean(inviteId), `status ${created.status}, id ${inviteId ?? "none"}`);
  check("invite id is un-guessable (≥20 chars)", typeof inviteId === "string" && inviteId.length >= 20, `len ${inviteId?.length ?? 0}`);

  // 3. Public shell leaks no private data
  r = await fetch(`${BASE}/api/invites/${inviteId}/shell`);
  const shell = await r.json().catch(() => ({}));
  const shellText = JSON.stringify(shell);
  check("shell → 200", r.status === 200, `status ${r.status}`);
  check("shell is locked", shell.locked === true, `locked=${shell.locked}`);
  check("shell leaks no title", !shellText.includes("شب شعر خصوصی"), shellText.slice(0, 120));
  check("shell leaks no location", !shellText.includes("انقلاب"), shellText.slice(0, 120));
  check("shell has no private keys", !("title" in shell) && !("locationSummary" in shell) && !("coverUrl" in shell), Object.keys(shell).join(","));

  // 4. Authorized read without grant → 403
  r = await fetch(`${BASE}/api/invites/${inviteId}`);
  check("authorized read without grant → 403", r.status === 403, `status ${r.status}`);

  // 5. Wrong password → refused, no grant
  r = await fetch(`${BASE}/api/invites/${inviteId}/unlock`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ password: "wrong-password" }),
  });
  const wrongGrant = cookieFrom(r, `planchie_invite_${inviteId}`);
  check("wrong password → refused", r.status === 401 || r.status === 403, `status ${r.status}`);
  check("wrong password issues no grant", wrongGrant === null, wrongGrant ? "grant leaked" : "no grant");

  // 6. Correct password → grant cookie
  r = await fetch(`${BASE}/api/invites/${inviteId}/unlock`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ password: PASSWORD }),
  });
  const grant = cookieFrom(r, `planchie_invite_${inviteId}`);
  const unlocked = await r.json().catch(() => ({}));
  check("correct password → 200", r.status === 200, `status ${r.status}`);
  check("grant cookie issued", Boolean(grant), grant ? "set" : "MISSING");
  check("unlock reveals title", unlocked.invite?.title === "شب شعر خصوصی", `got "${unlocked.invite?.title ?? "none"}"`);

  // 7. Authorized read WITH grant → 200 + title
  r = await fetch(`${BASE}/api/invites/${inviteId}`, { headers: { cookie: grant } });
  const auth = await r.json().catch(() => ({}));
  check("authorized read with grant → 200", r.status === 200, `status ${r.status}`);
  check("authorized read reveals title", auth.invite?.title === "شب شعر خصوصی", `got "${auth.invite?.title ?? "none"}"`);

  // 8. Grant is scoped — it must not unlock a different invite
  const other = await createInvite(session, {
    planId: "devplan_e2e_invite_2",
    title: "دعوت دیگر",
    password: "other-pass-99",
  });
  r = await fetch(`${BASE}/api/invites/${other.data.id}`, { headers: { cookie: grant } });
  check("grant does not unlock another invite → 403", r.status === 403, `status ${r.status}`);

  // 9. Open invite (no password) unlocks without a password
  const open = await createInvite(session, { planId: "devplan_e2e_open", title: "دعوت باز" });
  r = await fetch(`${BASE}/api/invites/${open.data.id}/unlock`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({}),
  });
  const openGrant = cookieFrom(r, `planchie_invite_${open.data.id}`);
  check("open invite unlocks without password", r.status === 200 && Boolean(openGrant), `status ${r.status}`);

  // 10. Cancelled invite → shell reports cancelled, unlock refused.
  // Cancellation is admin-only (POST /api/admin/invitations/[id]/cancel), so
  // this uses the seeded admin account. A non-admin must be refused.
  const toCancel = await createInvite(session, { planId: "devplan_e2e_cancel", title: "دعوت لغوشدنی" });
  r = await fetch(`${BASE}/api/admin/invitations/${toCancel.data.id}/cancel`, {
    method: "POST",
    headers: { cookie: session },
  });
  check("non-admin cancel → 403", r.status === 403, `status ${r.status}`);

  const adminSession = await login(ADMIN_PHONE);
  r = await fetch(`${BASE}/api/admin/invitations/${toCancel.data.id}/cancel`, {
    method: "POST",
    headers: { cookie: adminSession },
  });
  const cancelStatus = r.status;
  r = await fetch(`${BASE}/api/invites/${toCancel.data.id}/shell`);
  const cancelledShell = await r.json().catch(() => ({}));
  check("admin cancel invite → 200", cancelStatus === 200, `status ${cancelStatus}`);
  check("cancelled shell reports cancelled", cancelledShell.cancelled === true, `cancelled=${cancelledShell.cancelled}`);
  r = await fetch(`${BASE}/api/invites/${toCancel.data.id}/unlock`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({}),
  });
  check("cancelled invite unlock refused", r.status >= 400, `status ${r.status}`);

  // 11. maxUses=1 → second unlock refused
  const single = await createInvite(session, { planId: "devplan_e2e_single", title: "یک‌بارمصرف", maxUses: 1 });
  r = await fetch(`${BASE}/api/invites/${single.data.id}/unlock`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({}),
  });
  const firstUse = r.status;
  r = await fetch(`${BASE}/api/invites/${single.data.id}/unlock`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({}),
  });
  check("maxUses=1 first unlock ok", firstUse === 200, `status ${firstUse}`);
  check("maxUses=1 second unlock refused", r.status >= 400, `status ${r.status}`);

  // 12. Rate limit: 5 wrong attempts, then the correct password is refused
  const limited = await createInvite(session, { planId: "devplan_e2e_limit", title: "محدود", password: "right-pass-77" });
  let lastStatus = 0;
  for (let i = 0; i < 5; i++) {
    r = await fetch(`${BASE}/api/invites/${limited.data.id}/unlock`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: `bad-${i}` }),
    });
    lastStatus = r.status;
  }
  r = await fetch(`${BASE}/api/invites/${limited.data.id}/unlock`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ password: "right-pass-77" }),
  });
  check("rate limit blocks after 5 wrong attempts", r.status === 429 || r.status === 403, `wrong-attempt status ${lastStatus}, then correct → ${r.status}`);

  const failed = results.filter((x) => !x.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length > 0) process.exit(1);
}

main().catch((err) => {
  console.error("E2E error:", err.message);
  process.exit(1);
});
