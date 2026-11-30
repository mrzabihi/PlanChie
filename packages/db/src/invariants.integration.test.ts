import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";

/**
 * Integration tests for the DB invariants that cannot be proven by unit tests:
 *   I1  — plan_seats_within_capacity_chk rejects an oversell
 *   I3  — trg_paid_membership rejects a confirmed paid membership with no paid order
 *   I13 — trg_audit_plan writes an audit_log row on a plan status change
 *   FK  — order_price_tier_plan_fk rejects a tier that belongs to another plan
 *
 * These require a real PostgreSQL 16 with the migrations applied. They run in CI
 * (the `build` job has a postgres:16 service container). Locally, if no database
 * is reachable, the whole suite is skipped rather than failing — see
 * `finding-no-local-postgres-or-docker`.
 */

const connectionString =
  process.env.DATABASE_URL ?? "postgres://planchie:planchie@localhost:5432/planchie";

// Probe once at module load. ECONNREFUSED is immediate, so this is cheap locally.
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

describe.skipIf(!available)("DB invariants (integration)", () => {
  let sql: ReturnType<typeof postgres>;
  let seq = 0;
  const uniq = (label: string) => `${label}-${Date.now()}-${seq++}`;

  /** First row of a query, asserting it exists (noUncheckedIndexedAccess). */
  function first<T>(rows: T[]): T {
    const row = rows[0];
    if (row === undefined) throw new Error("expected at least one row");
    return row;
  }

  beforeAll(async () => {
    sql = postgres(connectionString, { max: 1 });
    const db = drizzle(sql);
    // Idempotent: drizzle tracks applied migrations in __drizzle_migrations.
    await migrate(db, { migrationsFolder });
  });

  afterAll(async () => {
    if (!sql) return;
    await sql`TRUNCATE
      audit_log, ticket, payment, "order", plan_membership,
      invitation, invite_session, price_tier, plan_stop, plan_location,
      plan, session, otp_challenge, user_preference, "user"
      RESTART IDENTITY CASCADE`;
    await sql.end({ timeout: 5 });
  });

  async function makeUser(): Promise<string> {
    const rows = await sql`
      INSERT INTO "user" (email) VALUES (${uniq("u") + "@test.dev"}) RETURNING id`;
    return first(rows).id as string;
  }

  async function makePlan(
    hostId: string,
    o: { priceModel?: string; capacity?: number | null; seatsTaken?: number; status?: string } = {},
  ): Promise<string> {
    const rows = await sql`
      INSERT INTO plan (host_id, title, price_model, capacity, seats_taken, status)
      VALUES (
        ${hostId}, ${"Test Plan"},
        ${o.priceModel ?? "free"},
        ${o.capacity === undefined ? 10 : o.capacity},
        ${o.seatsTaken ?? 0},
        ${o.status ?? "draft"}
      ) RETURNING id`;
    return first(rows).id as string;
  }

  // ── I1: never oversell ──────────────────────────────────────────────────
  it("I1: rejects seats_taken > capacity", async () => {
    const host = await makeUser();
    const planId = await makePlan(host, { capacity: 2, seatsTaken: 0 });

    await expect(
      sql`UPDATE plan SET seats_taken = 3 WHERE id = ${planId}`,
    ).rejects.toThrow(/plan_seats_within_capacity_chk/);
  });

  it("I1: allows seats_taken == capacity (full but not over)", async () => {
    const host = await makeUser();
    const planId = await makePlan(host, { capacity: 2, seatsTaken: 0 });

    await sql`UPDATE plan SET seats_taken = 2 WHERE id = ${planId}`;
    const rows = await sql`SELECT seats_taken FROM plan WHERE id = ${planId}`;
    expect(first(rows).seats_taken).toBe(2);
  });

  // ── I3: paid membership requires a paid/fulfilled order ─────────────────
  it("I3: rejects a confirmed paid membership with no order", async () => {
    const host = await makeUser();
    const member = await makeUser();
    const planId = await makePlan(host, { priceModel: "paid", capacity: 10 });

    await expect(
      sql.begin(async (tx) => {
        await tx`INSERT INTO plan_membership (plan_id, user_id, status, source, order_id)
                 VALUES (${planId}, ${member}, 'confirmed', 'open', NULL)`;
      }),
    ).rejects.toThrow(/paid membership requires order_id/);
  });

  it("I3: rejects a confirmed paid membership whose order is not paid", async () => {
    const host = await makeUser();
    const member = await makeUser();
    const planId = await makePlan(host, { priceModel: "paid", capacity: 10 });
    const orders = await sql`
      INSERT INTO "order" (plan_id, user_id, amount, idempotency_key, status)
      VALUES (${planId}, ${member}, 100000, ${uniq("idem")}, 'held') RETURNING id`;
    const orderId = first(orders).id;

    await expect(
      sql.begin(async (tx) => {
        await tx`INSERT INTO plan_membership (plan_id, user_id, status, source, order_id)
                 VALUES (${planId}, ${member}, 'confirmed', 'open', ${orderId})`;
      }),
    ).rejects.toThrow(/paid membership requires paid\/fulfilled order/);
  });

  it("I3: allows a confirmed paid membership backed by a paid order", async () => {
    const host = await makeUser();
    const member = await makeUser();
    const planId = await makePlan(host, { priceModel: "paid", capacity: 10 });
    const orders = await sql`
      INSERT INTO "order" (plan_id, user_id, amount, idempotency_key, status)
      VALUES (${planId}, ${member}, 100000, ${uniq("idem")}, 'paid') RETURNING id`;
    const orderId = first(orders).id;

    await sql.begin(async (tx) => {
      await tx`INSERT INTO plan_membership (plan_id, user_id, status, source, order_id)
               VALUES (${planId}, ${member}, 'confirmed', 'open', ${orderId})`;
    });

    const rows = await sql`
      SELECT status FROM plan_membership WHERE plan_id = ${planId} AND user_id = ${member}`;
    expect(first(rows).status).toBe("confirmed");
  });

  it("I3: allows a comped membership on a paid plan without an order", async () => {
    const host = await makeUser();
    const member = await makeUser();
    const planId = await makePlan(host, { priceModel: "paid", capacity: 10 });

    await sql.begin(async (tx) => {
      await tx`INSERT INTO plan_membership (plan_id, user_id, status, source, order_id, comped_reason)
               VALUES (${planId}, ${member}, 'confirmed', 'comped', NULL, 'host guest')`;
    });

    const rows = await sql`
      SELECT status FROM plan_membership WHERE plan_id = ${planId} AND user_id = ${member}`;
    expect(first(rows).status).toBe("confirmed");
  });

  // ── I13: audit sensitive transitions ────────────────────────────────────
  it("I13: writes an audit_log row when a plan status changes", async () => {
    const host = await makeUser();
    const planId = await makePlan(host, { status: "draft" });

    await sql`UPDATE plan SET status = 'published' WHERE id = ${planId}`;

    const rows = await sql`
      SELECT action, entity_type, entity_id FROM audit_log WHERE entity_id = ${planId}`;
    expect(rows.length).toBeGreaterThanOrEqual(1);
    expect(first(rows).action).toBe("plan.UPDATE");
    expect(first(rows).entity_type).toBe("plan");
  });

  it("I13: does NOT audit a no-op status update", async () => {
    const host = await makeUser();
    const planId = await makePlan(host, { status: "draft" });

    // Same value — the WHEN (OLD.status IS DISTINCT FROM NEW.status) guard skips it.
    await sql`UPDATE plan SET status = 'draft' WHERE id = ${planId}`;

    const rows = await sql`SELECT id FROM audit_log WHERE entity_id = ${planId}`;
    expect(rows.length).toBe(0);
  });

  // ── Composite FK: order.price_tier must belong to order.plan ────────────
  it("FK: rejects an order whose price tier belongs to another plan", async () => {
    const host = await makeUser();
    const planA = await makePlan(host);
    const planB = await makePlan(host);
    const tiers = await sql`
      INSERT INTO price_tier (plan_id, name, amount)
      VALUES (${planA}, 'Tier A', 1000) RETURNING id`;
    const tierId = first(tiers).id;

    await expect(
      sql`INSERT INTO "order" (plan_id, user_id, amount, idempotency_key, price_tier_id)
          VALUES (${planB}, ${host}, 1000, ${uniq("idem")}, ${tierId})`,
    ).rejects.toThrow(/order_price_tier_plan_fk/);
  });

  it("FK: allows an order whose price tier belongs to the same plan", async () => {
    const host = await makeUser();
    const planId = await makePlan(host);
    const tiers = await sql`
      INSERT INTO price_tier (plan_id, name, amount)
      VALUES (${planId}, 'Tier', 1000) RETURNING id`;
    const tierId = first(tiers).id;

    const orders = await sql`
      INSERT INTO "order" (plan_id, user_id, amount, idempotency_key, price_tier_id)
      VALUES (${planId}, ${host}, 1000, ${uniq("idem")}, ${tierId}) RETURNING id`;
    expect(first(orders).id).toBeTruthy();
  });
});
