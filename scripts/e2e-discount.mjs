/**
 * E2E: discount codes (owner directive 2026-12-13).
 *
 * Covers the host-scoped server contract:
 *  1. unauthenticated list → 401
 *  2. create a draft plan (host)
 *  3. create a percent code → 201, canonical upper-case
 *  4. list codes → the created code is present
 *  5. duplicate code → 422
 *  6. invalid format → 422
 *  7. percent > 100 → 422
 *  8. a second user cannot list the host's codes → 403
 *  9. a second user cannot create a code on the host's plan → 403
 * 10. disable the code → 200, status becomes disabled
 * 11. disable an unknown code → 404
 *
 * The dev OTP code is read from apps/web/.env.local and NEVER printed.
 * Run: node scripts/e2e-discount.mjs
 */
import { readFileSync } from "node:fs";

const BASE = process.env.E2E_BASE ?? "http://localhost:3000";
const HOST_PHONE = "+989121234567";
const OTHER_PHONE = "+989121234568";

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

async function login(phone) {
  const otp = readDevOtp();
  let r = await fetch(`${BASE}/api/auth/otp/request`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identifier: phone, channel: "sms" }),
  });
  if (r.status !== 200) throw new Error(`request OTP failed for ${phone}: ${r.status}`);
  r = await fetch(`${BASE}/api/auth/otp/verify`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identifier: phone, otp }),
  });
  const cookie = (r.headers.get("set-cookie") ?? "").split(";")[0];
  if (r.status !== 200 || !cookie) throw new Error(`verify OTP failed for ${phone}: ${r.status}`);
  return cookie;
}

const json = (cookie) => ({ "content-type": "application/json", cookie });

async function main() {
  const host = await login(HOST_PHONE);
  check("host login (OTP)", Boolean(host));

  // 1. Unauthenticated list → 401
  let r = await fetch(`${BASE}/api/plans/00000000-0000-4000-8000-000000000000/discounts`);
  check("unauthenticated list → 401", r.status === 401, `status ${r.status}`);

  // 2. Create a draft plan (host)
  r = await fetch(`${BASE}/api/plans`, {
    method: "POST",
    headers: json(host),
    body: JSON.stringify({ title: "پلن تخفیف E2E", deliveryMode: "onsite", visibility: "private" }),
  });
  const created = await r.json();
  const planId = created.id;
  check("create draft plan", r.status === 201 && Boolean(planId), `status ${r.status}`);

  // 3. Create a percent code → 201, canonical upper-case
  r = await fetch(`${BASE}/api/plans/${planId}/discounts`, {
    method: "POST",
    headers: json(host),
    body: JSON.stringify({ code: "half50", kind: "percent", value: 50 }),
  });
  const codeRes = await r.json();
  check(
    "create percent code → 201",
    r.status === 201 && codeRes.code === "HALF50",
    `status ${r.status}, code ${codeRes.code}`,
  );
  const codeId = codeRes.id;

  // 4. List codes → the created code is present
  r = await fetch(`${BASE}/api/plans/${planId}/discounts`, { headers: { cookie: host } });
  const listRes = await r.json();
  check(
    "list codes contains HALF50",
    r.status === 200 && Array.isArray(listRes.codes) && listRes.codes.some((c) => c.code === "HALF50"),
    `status ${r.status}, count ${listRes.codes?.length}`,
  );

  // 5. Duplicate code → 422
  r = await fetch(`${BASE}/api/plans/${planId}/discounts`, {
    method: "POST",
    headers: json(host),
    body: JSON.stringify({ code: "HALF50", kind: "amount", value: 1000 }),
  });
  check("duplicate code → 422", r.status === 422, `status ${r.status}`);

  // 6. Invalid format → 422
  r = await fetch(`${BASE}/api/plans/${planId}/discounts`, {
    method: "POST",
    headers: json(host),
    body: JSON.stringify({ code: "TOOLONG7", kind: "amount", value: 1000 }),
  });
  check("invalid format → 422", r.status === 422, `status ${r.status}`);

  // 7. Percent > 100 → 422
  r = await fetch(`${BASE}/api/plans/${planId}/discounts`, {
    method: "POST",
    headers: json(host),
    body: JSON.stringify({ code: "BIG", kind: "percent", value: 150 }),
  });
  check("percent > 100 → 422", r.status === 422, `status ${r.status}`);

  // 8. A second user cannot list the host's codes → 403
  const other = await login(OTHER_PHONE);
  r = await fetch(`${BASE}/api/plans/${planId}/discounts`, { headers: { cookie: other } });
  check("non-host list → 403", r.status === 403, `status ${r.status}`);

  // 9. A second user cannot create a code on the host's plan → 403
  r = await fetch(`${BASE}/api/plans/${planId}/discounts`, {
    method: "POST",
    headers: json(other),
    body: JSON.stringify({ code: "EVIL", kind: "amount", value: 1000 }),
  });
  check("non-host create → 403", r.status === 403, `status ${r.status}`);

  // 10. Disable the code → 200, status becomes disabled
  r = await fetch(`${BASE}/api/plans/${planId}/discounts/${codeId}`, {
    method: "DELETE",
    headers: { cookie: host },
  });
  check("disable code → 200", r.status === 200, `status ${r.status}`);
  r = await fetch(`${BASE}/api/plans/${planId}/discounts`, { headers: { cookie: host } });
  const afterDisable = await r.json();
  const disabled = afterDisable.codes?.find((c) => c.id === codeId);
  check("code is disabled", disabled?.status === "disabled", `status ${disabled?.status}`);

  // 11. Disable an unknown code → 404
  r = await fetch(`${BASE}/api/plans/${planId}/discounts/00000000-0000-4000-8000-0000000000ee`, {
    method: "DELETE",
    headers: { cookie: host },
  });
  check("disable unknown code → 404", r.status === 404, `status ${r.status}`);

  const passed = results.filter((x) => x.ok).length;
  console.log(`\n${passed}/${results.length} checks passed`);
  if (passed !== results.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
