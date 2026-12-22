import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";

/**
 * SE06 — reversible upgrade invariants (integration).
 *
 * After migration 0051:
 *   - a live duplicate occurrence (same plan + starts_at) is rejected by
 *     `occurrence_plan_starts_live_uq`;
 *   - a soft-deleted duplicate is still allowed (history is preserved);
 *   - `user_profile.avatar_url` rejects external URLs and accepts internal
 *     paths + initials values;
 *   - `occurrence_dedupe_log` and `user_profile.legacy_avatar_url` exist.
 *
 * Skipped locally when no Postgres is reachable (same probe as invariants).
 */

const connectionString =
  process.env.DATABASE_URL ?? "postgres://planchie:planchie@localhost:5432/planchie";

let available = false;
try {
  const probe = postgres(connectionString, { max: 1, connect_timeout: 3 });
  await probe`SELECT 1`;
  await probe.end({ timeout: 1 });
  available = true;
} catch {
  available = false;
}

const here = dirname(fileURLToPath(import.meta.url));
const migrationsFolder = resolve(here, "../migrations");

describe.skipIf(!available)("SE06 reversible upgrade (integration)", () => {
  let sql: ReturnType<typeof postgres>;
  let seq = 0;
  const uniq = (label: string) => `${label}-${Date.now()}-${seq++}`;

  function first<T>(rows: T[]): T {
    const row = rows[0];
    if (row === undefined) throw new Error("expected at least one row");
    return row;
  }

  beforeAll(async () => {
    sql = postgres(connectionString, { max: 1 });
    const db = drizzle(sql);
    await migrate(db, { migrationsFolder });
  });

  afterAll(async () => {
    if (!sql) return;
    await sql`TRUNCATE
      occurrence_dedupe_log, occurrence, plan, session, otp_challenge,
      user_preference, user_search_history, blocked_user, "user"
      RESTART IDENTITY CASCADE`;
    await sql.end({ timeout: 5 });
  });

  async function makeUser(): Promise<string> {
    const rows = await sql`
      INSERT INTO "user" (email) VALUES (${uniq("se06") + "@test.dev"}) RETURNING id`;
    return first(rows).id as string;
  }

  async function makePlan(hostId: string): Promise<string> {
    const rows = await sql`
      INSERT INTO plan (host_id, title, price_model, capacity, seats_taken, status)
      VALUES (${hostId}, ${"SE06 Plan"}, 'free', 10, 0, 'draft') RETURNING id`;
    return first(rows).id as string;
  }

  it("rejects a second live occurrence with the same plan and starts_at", async () => {
    const host = await makeUser();
    const planId = await makePlan(host);
    const startsAt = "2027-01-01T10:00:00.000Z";
    await sql`
      INSERT INTO occurrence (plan_id, starts_at, capacity, capacity_unlimited_confirmed_by)
      VALUES (${planId}, ${startsAt}, 10, NULL)`;
    await expect(
      sql`INSERT INTO occurrence (plan_id, starts_at, capacity)
          VALUES (${planId}, ${startsAt}, 10)`,
    ).rejects.toThrow(/occurrence_plan_starts_live_uq/);
  });

  it("allows a soft-deleted duplicate (history preserved)", async () => {
    const host = await makeUser();
    const planId = await makePlan(host);
    const startsAt = "2027-01-02T10:00:00.000Z";
    await sql`
      INSERT INTO occurrence (plan_id, starts_at, capacity)
      VALUES (${planId}, ${startsAt}, 10)`;
    await sql`
      INSERT INTO occurrence (plan_id, starts_at, capacity, deleted_at)
      VALUES (${planId}, ${startsAt}, 10, now())`;
    const rows = await sql`
      SELECT count(*)::int AS n FROM occurrence WHERE plan_id = ${planId}`;
    expect(first(rows).n).toBe(2);
  });

  it("rejects an external avatar_url and accepts internal + initials values", async () => {
    const userId = await makeUser();
    await expect(
      sql`INSERT INTO user_profile (user_id, avatar_url)
          VALUES (${userId}, 'https://evil.example/a.png')`,
    ).rejects.toThrow(/user_profile_avatar_url_chk/);

    await sql`INSERT INTO user_profile (user_id, avatar_url)
              VALUES (${userId}, '/brand/avatars/01-thoughtful-man.webp')`;
    await sql`UPDATE user_profile SET avatar_url = 'initials:abc123' WHERE user_id = ${userId}`;
    const rows = await sql`SELECT avatar_url FROM user_profile WHERE user_id = ${userId}`;
    expect(first(rows).avatar_url).toBe("initials:abc123");
  });

  it("has the dedupe log table and legacy avatar column", async () => {
    const log = await sql`
      SELECT count(*)::int AS n FROM occurrence_dedupe_log`;
    expect(first(log).n).toBe(0);
    const col = await sql`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'user_profile' AND column_name = 'legacy_avatar_url'`;
    expect(col.length).toBe(1);
  });
});
