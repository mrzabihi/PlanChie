/**
 * Visual-QA snapshotter for the web app (authenticated routes).
 *
 * Performs the real OTP login IN MEMORY: the dev OTP code is read from
 * apps/web/.env.local and used here; it is never printed or written to disk.
 * The resulting session cookie is kept in memory only. For each route it
 * fetches the real server-rendered HTML, inlines the real stylesheets, strips
 * <script> tags (so the static snapshot does not try to hydrate), and writes a
 * secret-free .html file for visual inspection.
 *
 * Output: /tmp/web-snap/<route>.html  (no credentials, no session cookie)
 * Run:    node scripts/snapshot-web.mjs [route ...]
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const BASE = process.env.E2E_WEB_BASE ?? "http://localhost:3000";
const OUT = process.env.SNAP_OUT ?? "/tmp/web-snap";
const PHONE = process.env.E2E_PHONE ?? "09121111001";

function readEnv(file, key) {
  const env = readFileSync(new URL(file, import.meta.url), "utf8");
  const m = env.match(new RegExp(`^${key}=(.+)$`, "m"));
  if (!m) throw new Error(`${key} not set`);
  return m[1].trim().replace(/^["']|["']$/g, "");
}

const ROUTES = [
  ["home", "/home"],
  ["discover", "/discover"],
  ["plans", "/plans"],
  ["plans-manage", "/plans/manage"],
  ["plans-new", "/plans/new"],
  ["profile", "/profile"],
  ["passport", "/passport"],
  ["groups", "/groups"],
  ["invites", "/invites"],
  ["tickets", "/tickets"],
  ["calendar", "/calendar"],
  ["map", "/map"],
  ["settings", "/settings"],
  ["notifications", "/notifications"],
  ["friends", "/friends"],
  ["debts", "/debts"],
  ["albums", "/albums"],
  ["support", "/support"],
];

async function login() {
  const code = readEnv("../apps/web/.env.local", "DEV_OTP_CODE");

  const reqRes = await fetch(`${BASE}/api/auth/otp/request`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identifier: PHONE, channel: "sms" }),
  });
  if (!reqRes.ok) throw new Error(`otp request ${reqRes.status}: ${await reqRes.text()}`);

  const verRes = await fetch(`${BASE}/api/auth/otp/verify`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identifier: PHONE, otp: code }),
  });
  if (!verRes.ok) throw new Error(`otp verify ${verRes.status}: ${await verRes.text()}`);

  const setCookie = verRes.headers.getSetCookie?.() ?? [];
  const cookie = setCookie.map((c) => c.split(";")[0]).join("; ");
  if (!cookie) throw new Error("no session cookie returned");
  return cookie;
}

async function fetchCss(html) {
  const hrefs = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g)].map((m) => m[1]);
  let css = "";
  for (const href of hrefs) {
    const url = href.startsWith("http") ? href : `${BASE}${href}`;
    try {
      const res = await fetch(url);
      if (res.ok) css += `\n/* ${href} */\n` + (await res.text());
    } catch {
      /* skip a stylesheet that fails */
    }
  }
  return css;
}

function stripScripts(html) {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<link[^>]+rel="stylesheet"[^>]*>/gi, "")
    .replace(/<link[^>]+rel="preload"[^>]*>/gi, "");
}

async function snapshot(cookie, name, path) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { cookie, "user-agent": "snapshot-web" },
    redirect: "manual",
  });
  if (res.status >= 300 && res.status < 400) {
    return { name, path, status: res.status, note: `redirect → ${res.headers.get("location")}` };
  }
  const html = await res.text();
  const css = await fetchCss(html);
  const out = stripScripts(html).replace("</head>", `<style>${css}</style></head>`);
  writeFileSync(`${OUT}/${name}.html`, out);
  return { name, path, status: res.status, bytes: out.length };
}

/**
 * --seed-invite: create a real plan (with a NO 6 sticker) + an open invite for
 * it, then snapshot the invite page in BOTH states (locked shell is skipped —
 * an open invite unlocks directly). Prints only the invite id, never a secret.
 * This lives inside the approved snapshotter so the dev OTP is consumed in
 * memory exactly like the normal path.
 */
async function seedInvite(cookie) {
  const planRes = await fetch(`${BASE}/api/plans`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({
      title: "شب شعر و موسیقی در کافه",
      world: "موسیقی",
      artChoice: { kind: "sticker", id: 449, version: "v1" },
      draftStep: 0,
    }),
  });
  const plan = await planRes.json();
  if (!planRes.ok || !plan.id) throw new Error(`plan create ${planRes.status}: ${plan.message_fa ?? ""}`);

  const invRes = await fetch(`${BASE}/api/invites`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({
      planId: plan.id,
      title: "شب شعر و موسیقی در کافه",
      startAt: Date.now() + 3 * 24 * 3600 * 1000,
      endAt: Date.now() + 3 * 24 * 3600 * 1000 + 3 * 3600 * 1000,
      locationSummary: "تهران، محدودهٔ ونک",
    }),
  });
  const inv = await invRes.json();
  if (!invRes.ok || !inv.id) throw new Error(`invite create ${invRes.status}: ${inv.message_fa ?? ""}`);
  console.log(`seeded plan ${plan.id} + invite ${inv.id}`);
  return inv.id;
}

/**
 * --seed-ticket: create a PRIVATE plan (publishes directly, no editorial
 * queue), publish it, issue the caller's admission ticket, then snapshot the
 * owner-only ticket page. The credential is never printed — only the ticket id.
 */
async function seedTicket(cookie) {
  const planRes = await fetch(`${BASE}/api/plans`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({
      title: "کوه‌پیمایی صبح جمعه",
      world: "طبیعت",
      visibility: "private",
      artChoice: { kind: "sticker", id: 449, version: "v1" },
      draftStep: 0,
    }),
  });
  const plan = await planRes.json();
  if (!planRes.ok || !plan.id) throw new Error(`plan create ${planRes.status}: ${plan.message_fa ?? ""}`);

  const pubRes = await fetch(`${BASE}/api/plans/${plan.id}/publish`, {
    method: "POST",
    headers: { cookie },
  });
  if (!pubRes.ok) throw new Error(`publish ${pubRes.status}: ${await pubRes.text()}`);

  const tktRes = await fetch(`${BASE}/api/tickets`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ planId: plan.id }),
  });
  const tkt = await tktRes.json();
  if (!tktRes.ok || !tkt.ticket?.id) {
    throw new Error(`ticket issue ${tktRes.status}: ${tkt.message_fa ?? ""}`);
  }
  console.log(`seeded plan ${plan.id} + ticket ${tkt.ticket.id}`);
  return tkt.ticket.id;
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const cookie = await login();
  console.log("logged in (session cookie held in memory only)");

  const args = process.argv.slice(2);
  if (args.includes("--seed-ticket")) {
    const ticketId = await seedTicket(cookie);
    const r = await snapshot(cookie, "ticket", `/tickets/${ticketId}`);
    console.log(`  ${r.status} /tickets/${ticketId}${r.bytes ? ` (${r.bytes}b)` : ""}`);
    console.log(`\nwrote snapshot to ${OUT}`);
    return;
  }

  if (args.includes("--seed-invite")) {
    const inviteId = await seedInvite(cookie);
    // Unlock (open invite → no password) so the snapshot shows the open card.
    const unlockRes = await fetch(`${BASE}/api/invites/${inviteId}/unlock`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({}),
    });
    const grantCookie = (unlockRes.headers.getSetCookie?.() ?? [])
      .map((c) => c.split(";")[0])
      .join("; ");
    const r = await snapshot(
      [cookie, grantCookie].filter(Boolean).join("; "),
      "invite-open",
      `/invite/${inviteId}`,
    );
    console.log(`  ${r.status} /invite/${inviteId}${r.bytes ? ` (${r.bytes}b)` : ""}`);
    console.log(`\nwrote snapshot to ${OUT}`);
    return;
  }

  const only = args;
  // A bare path argument (starts with "/") is snapshotted under a derived name.
  const extra = only
    .filter((a) => a.startsWith("/"))
    .map((p) => [p.replace(/[^\w]+/g, "-").replace(/^-|-$/g, "") || "page", p]);
  const named = only.filter((a) => !a.startsWith("/"));
  const routes = extra.length || named.length
    ? [...ROUTES.filter(([n]) => named.includes(n)), ...extra]
    : ROUTES;

  for (const [name, path] of routes) {
    try {
      const r = await snapshot(cookie, name, path);
      console.log(`  ${r.status} ${path}${r.note ? " " + r.note : ""}${r.bytes ? ` (${r.bytes}b)` : ""}`);
    } catch (err) {
      console.log(`  ERR ${path}: ${err.message}`);
    }
  }
  console.log(`\nwrote snapshots to ${OUT}`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
