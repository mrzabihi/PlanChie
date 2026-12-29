/**
 * T13 helper — temporarily widen the wheel's active window so the spin frames
 * can be captured outside 09:00–23:00 Tehran time, then restore it.
 *
 * Reads ADMIN_SERVICE_TOKEN from apps/web/.env.local inside this process and
 * never prints it. The wheel dev store is in-memory only, so a restart also
 * resets it.
 *
 * Usage: node scripts/qa-wheel-window.mjs open|restore
 */
import { readFileSync } from "node:fs";

const mode = process.argv[2] ?? "open";
const envPath = "apps/web/.env.local";
const env = readFileSync(envPath, "utf8");
const m = env.match(/^ADMIN_SERVICE_TOKEN=(.*)$/m);
const token = m ? m[1].trim().replace(/^["']|["']$/g, "") : "";
if (!token || token.length < 16) {
  console.error("ADMIN_SERVICE_TOKEN missing in apps/web/.env.local");
  process.exit(1);
}

const input =
  mode === "open"
    ? { windowStartHour: 0, windowEndHour: 23, reason: "T13 visual QA window" }
    : { windowStartHour: 9, windowEndHour: 23, reason: "T13 visual QA restore" };

const res = await fetch("http://localhost:3000/api/internal/admin/surprise-wheel", {
  method: "POST",
  headers: {
    "content-type": "application/json",
    authorization: `Bearer ${token}`,
  },
  body: JSON.stringify({
    action: "policy",
    input,
    __actor: { adminId: "qa-t13", role: "super_admin", canWrite: true },
  }),
});
const data = await res.json().catch(() => ({}));
if (!res.ok) {
  console.error("policy update failed", res.status, data.code ?? "");
  process.exit(1);
}
console.log(
  JSON.stringify({
    ok: true,
    mode,
    windowStartHour: data.policy?.windowStartHour,
    windowEndHour: data.policy?.windowEndHour,
    version: data.policy?.version,
  }),
);
