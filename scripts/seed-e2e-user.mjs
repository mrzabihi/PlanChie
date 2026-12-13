/**
 * Seed one real platform user through the OTP flow, for the admin IAM E2E.
 *
 * The dev OTP code is read from apps/web/.env.local and used here; it is NEVER
 * printed or written to disk. The user is created in the web process's in-memory
 * dev store, so the admin bridge can then list it as a provisioning candidate.
 *
 * Run: node scripts/seed-e2e-user.mjs
 * Prints only the created user's id (non-secret).
 */
import { readFileSync } from "node:fs";

const BASE = process.env.E2E_BASE ?? "http://localhost:3000";

function readEnv(file, key) {
  const env = readFileSync(new URL(file, import.meta.url), "utf8");
  const m = env.match(new RegExp(`^${key}=(.+)$`, "m"));
  if (!m) throw new Error(`${key} not set in ${file}`);
  return m[1].trim().replace(/^["']|["']$/g, "");
}

async function main() {
  const otp = readEnv("../apps/web/.env.local", "DEV_OTP_CODE");
  // A unique phone per run so re-runs create distinct users.
  const phone = `0912${String(Date.now()).slice(-7)}`;

  let r = await fetch(`${BASE}/api/auth/otp/request`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identifier: phone }),
  });
  if (!r.ok) {
    console.error("otp request failed", r.status, await r.text());
    process.exit(1);
  }

  r = await fetch(`${BASE}/api/auth/otp/verify`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identifier: phone, otp }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    console.error("otp verify failed", r.status, JSON.stringify(j));
    process.exit(2);
  }

  // Resolve the created user's id via the admin bridge (service token).
  const token = readEnv("../apps/web/.env.local", "ADMIN_SERVICE_TOKEN");
  r = await fetch(`${BASE}/api/internal/admin/users`, {
    headers: { authorization: `Bearer ${token}` },
  });
  const users = await r.json().catch(() => ({ rows: [] }));
  const created = (users.rows ?? [])[0];
  console.log(JSON.stringify({ ok: true, userId: created?.id ?? null, total: (users.rows ?? []).length }));
}

main().catch((err) => {
  console.error("seed error:", err.message);
  process.exit(1);
});
