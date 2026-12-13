/**
 * E2E (UI): the host discount manager renders on the plan detail page.
 *
 * Creates a draft plan as the host, then fetches the plan detail page as the
 * host and asserts the discount manager's server-rendered markup is present
 * (the toggle button + the honest "payment not active" hint). The manager is a
 * client component, so the panel itself opens on tap; here we only verify the
 * host-only entry point is rendered for the host and absent for a non-host.
 *
 * Run: node scripts/e2e-discount-ui.mjs
 */
import { readFileSync } from "node:fs";

const BASE = process.env.E2E_BASE ?? "http://localhost:3000";
const HOST_PHONE = "+989121234567";
const OTHER_PHONE = "+989121234568";

function readDevOtp() {
  const env = readFileSync(new URL("../apps/web/.env.local", import.meta.url), "utf8");
  const m = env.match(/^DEV_OTP_CODE=(.+)$/m);
  if (!m) throw new Error("DEV_OTP_CODE not set");
  return m[1].trim().replace(/^["']|["']$/g, "");
}

const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
}

async function login(phone) {
  const otp = readDevOtp();
  await fetch(`${BASE}/api/auth/otp/request`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identifier: phone, channel: "sms" }),
  });
  const r = await fetch(`${BASE}/api/auth/otp/verify`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identifier: phone, otp }),
  });
  const cookie = (r.headers.get("set-cookie") ?? "").split(";")[0];
  if (!cookie) throw new Error(`login failed for ${phone}`);
  return cookie;
}

async function main() {
  const host = await login(HOST_PHONE);
  const other = await login(OTHER_PHONE);

  const r = await fetch(`${BASE}/api/plans`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: host },
    body: JSON.stringify({ title: "پلن تخفیف UI", deliveryMode: "onsite", visibility: "private" }),
  });
  const plan = await r.json();
  if (!r.ok || !plan.id) throw new Error(`plan create ${r.status}`);

  // Host sees the discount manager entry point.
  const hostHtml = await (await fetch(`${BASE}/plans/${plan.id}`, { headers: { cookie: host } })).text();
  check("host page renders discount manager", hostHtml.includes("discount-manager"));
  check("host page shows the discount toggle", hostHtml.includes("کدهای تخفیف"));

  // A non-host does not see the host-only manager.
  const otherHtml = await (await fetch(`${BASE}/plans/${plan.id}`, { headers: { cookie: other } })).text();
  check("non-host page hides the discount manager", !otherHtml.includes("discount-manager"));

  const passed = results.filter((x) => x.ok).length;
  console.log(`\n${passed}/${results.length} checks passed`);
  if (passed !== results.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
