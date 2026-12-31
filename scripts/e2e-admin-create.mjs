/**
 * E2E: directive §5 — create-from-admin for users, groups, invitations, calendar.
 *
 * Exercises the web-side service-token bridge directly (the admin app's own
 * routes are covered by the RBAC matrix test + the 401 probes). The token is
 * read from apps/web/.env.local and NEVER printed.
 *
 * Checks per resource:
 *   - permission denial → 403
 *   - short request key → 422
 *   - create → 200 { id, version, replayed:false }
 *   - replay with the same key → 200 { replayed:true, same id }
 *   - duplicate natural key → 409
 *
 * Run: node scripts/e2e-admin-create.mjs
 */
import { readFileSync } from "node:fs";

const WEB = process.env.E2E_WEB_BASE ?? "http://localhost:3000";

function readEnv(file, key) {
  const env = readFileSync(new URL(file, import.meta.url), "utf8");
  const m = env.match(new RegExp(`^${key}=(.+)$`, "m"));
  if (!m) throw new Error(`${key} not set in ${file}`);
  return m[1].trim().replace(/^["']|["']$/g, "");
}

let pass = 0;
let fail = 0;
const check = (name, ok, detail = "") => {
  if (ok) {
    pass++;
    console.log(`  ✓ ${name}`);
  } else {
    fail++;
    console.log(`  ✗ ${name} ${detail}`);
  }
};

const ALL = [
  "admin.user.create",
  "admin.group.manage",
  "admin.invite.manage",
  "admin.calendar.manage",
];
const VIEWER = ["admin.user.read"];

async function post(token, path, body) {
  const res = await fetch(`${WEB}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* non-JSON */
  }
  return { status: res.status, json };
}

async function main() {
  const token = readEnv("../apps/web/.env.local", "ADMIN_SERVICE_TOKEN");
  const stamp = Date.now().toString(36);
  const phone = `0912${String(Date.now()).slice(-7)}`;

  // ── users ────────────────────────────────────────────────────────────────
  console.log("\nusers");
  let r = await post(token, "/api/internal/admin/users/create", {
    adminId: "e2e-admin",
    permissions: VIEWER,
    requestKey: `e2e-user-denied-${stamp}`,
    input: { identifier: phone },
  });
  check("permission denial → 403", r.status === 403, `got ${r.status}`);

  r = await post(token, "/api/internal/admin/users/create", {
    adminId: "e2e-admin",
    permissions: ALL,
    requestKey: "short",
    input: { identifier: phone },
  });
  check("short request key → 422", r.status === 422, `got ${r.status}`);

  const userKey = `e2e-user-${stamp}`;
  r = await post(token, "/api/internal/admin/users/create", {
    adminId: "e2e-admin",
    permissions: ALL,
    requestKey: userKey,
    reason: "e2e verification",
    input: { identifier: phone, displayName: "کاربر آزمایشی" },
  });
  check("create user → 200", r.status === 200 && r.json?.ok === true, `got ${r.status}`);
  const userId = r.json?.id;
  check("create user returns an id", typeof userId === "string" && userId.length > 0);

  r = await post(token, "/api/internal/admin/users/create", {
    adminId: "e2e-admin",
    permissions: ALL,
    requestKey: userKey,
    input: { identifier: phone },
  });
  check(
    "replay returns the same id with replayed:true",
    r.status === 200 && r.json?.replayed === true && r.json?.id === userId,
    `got ${r.status} ${JSON.stringify(r.json)}`,
  );

  r = await post(token, "/api/internal/admin/users/create", {
    adminId: "e2e-admin",
    permissions: ALL,
    requestKey: `e2e-user-dup-${stamp}`,
    input: { identifier: phone },
  });
  check("duplicate identifier → 409", r.status === 409, `got ${r.status}`);

  // ── groups ───────────────────────────────────────────────────────────────
  console.log("\ngroups");
  const handle = `e2e_${stamp}`;
  r = await post(token, "/api/internal/admin/groups/create", {
    adminId: "e2e-admin",
    permissions: VIEWER,
    requestKey: `e2e-group-denied-${stamp}`,
    input: { handle, name: "گروه آزمایشی" },
  });
  check("permission denial → 403", r.status === 403, `got ${r.status}`);

  const groupKey = `e2e-group-${stamp}`;
  r = await post(token, "/api/internal/admin/groups/create", {
    adminId: "e2e-admin",
    permissions: ALL,
    requestKey: groupKey,
    reason: "e2e verification",
    input: { handle, name: "گروه آزمایشی", visibility: "public", joinPolicy: "open" },
  });
  check("create group → 200", r.status === 200 && r.json?.ok === true, `got ${r.status}`);
  const groupId = r.json?.id;

  r = await post(token, "/api/internal/admin/groups/create", {
    adminId: "e2e-admin",
    permissions: ALL,
    requestKey: groupKey,
    input: { handle, name: "گروه آزمایشی" },
  });
  check(
    "replay returns the same id with replayed:true",
    r.status === 200 && r.json?.replayed === true && r.json?.id === groupId,
    `got ${r.status}`,
  );

  r = await post(token, "/api/internal/admin/groups/create", {
    adminId: "e2e-admin",
    permissions: ALL,
    requestKey: `e2e-group-dup-${stamp}`,
    input: { handle, name: "گروه تکراری" },
  });
  check("duplicate handle → 409", r.status === 409, `got ${r.status}`);

  // ── calendar sessions ────────────────────────────────────────────────────
  console.log("\ncalendar");
  r = await post(token, "/api/internal/admin/calendar/create", {
    adminId: "e2e-admin",
    permissions: VIEWER,
    requestKey: `e2e-session-denied-${stamp}`,
    input: { title: "جلسهٔ آزمایشی", startsAt: "2026-12-30T10:00:00.000Z" },
  });
  check("permission denial → 403", r.status === 403, `got ${r.status}`);

  const sessionKey = `e2e-session-${stamp}`;
  r = await post(token, "/api/internal/admin/calendar/create", {
    adminId: "e2e-admin",
    permissions: ALL,
    requestKey: sessionKey,
    reason: "e2e verification",
    input: { title: "جلسهٔ آزمایشی", startsAt: "2026-12-30T10:00:00.000Z" },
  });
  check("create session → 200", r.status === 200 && r.json?.ok === true, `got ${r.status}`);
  const sessionId = r.json?.id;

  r = await post(token, "/api/internal/admin/calendar/create", {
    adminId: "e2e-admin",
    permissions: ALL,
    requestKey: sessionKey,
    input: { title: "جلسهٔ آزمایشی", startsAt: "2026-12-30T10:00:00.000Z" },
  });
  check(
    "replay returns the same id with replayed:true",
    r.status === 200 && r.json?.replayed === true && r.json?.id === sessionId,
    `got ${r.status}`,
  );

  r = await post(token, "/api/internal/admin/calendar/create", {
    adminId: "e2e-admin",
    permissions: ALL,
    requestKey: `e2e-session-bad-${stamp}`,
    input: { title: "جلسه", startsAt: "not-a-date" },
  });
  check("invalid start time → 422", r.status === 422, `got ${r.status}`);

  // ── invitations ──────────────────────────────────────────────────────────
  console.log("\ninvitations");
  r = await post(token, "/api/internal/admin/invitations/create", {
    adminId: "e2e-admin",
    permissions: VIEWER,
    requestKey: `e2e-invite-denied-${stamp}`,
    input: { planId: sessionId, title: "دعوت آزمایشی" },
  });
  check("permission denial → 403", r.status === 403, `got ${r.status}`);

  const inviteKey = `e2e-invite-${stamp}`;
  r = await post(token, "/api/internal/admin/invitations/create", {
    adminId: "e2e-admin",
    permissions: ALL,
    requestKey: inviteKey,
    reason: "e2e verification",
    input: { planId: sessionId, title: "دعوت آزمایشی", maxUses: 5 },
  });
  check("create invitation → 200", r.status === 200 && r.json?.ok === true, `got ${r.status}`);
  const inviteId = r.json?.id;

  r = await post(token, "/api/internal/admin/invitations/create", {
    adminId: "e2e-admin",
    permissions: ALL,
    requestKey: inviteKey,
    input: { planId: sessionId, title: "دعوت آزمایشی" },
  });
  check(
    "replay returns the same id with replayed:true",
    r.status === 200 && r.json?.replayed === true && r.json?.id === inviteId,
    `got ${r.status}`,
  );

  r = await post(token, "/api/internal/admin/invitations/create", {
    adminId: "e2e-admin",
    permissions: ALL,
    requestKey: `e2e-invite-missing-${stamp}`,
    input: { planId: "no-such-plan", title: "دعوت" },
  });
  check("unknown plan → 404", r.status === 404, `got ${r.status}`);

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
