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
      plan, session, otp_challenge, user_preference, user_search_history, blocked_user, "user"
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
    const status = o.status ?? "draft";
    // plan_published_at_chk requires published_at to be set exactly when the
    // status is one of the "live" states. Seed it together with the status so
    // fixtures never violate the invariant they are meant to exercise.
    const live = ["published", "full", "in_progress", "completed", "cancelled", "archived"];
    // postgres.js rejects a JS Date as a bound parameter; pass an ISO string.
    const publishedAt = live.includes(status) ? new Date().toISOString() : null;
    const rows = await sql`
      INSERT INTO plan (host_id, title, price_model, capacity, seats_taken, status, published_at)
      VALUES (
        ${hostId}, ${"Test Plan"},
        ${o.priceModel ?? "free"},
        ${o.capacity === undefined ? 10 : o.capacity},
        ${o.seatsTaken ?? 0},
        ${status},
        ${publishedAt}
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

    // Set published_at with the status so plan_published_at_chk is satisfied.
    await sql`UPDATE plan SET status = 'published', published_at = now() WHERE id = ${planId}`;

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

  // ── R2: published_at invariant ──────────────────────────────────────────
  it("R2: rejects published status without published_at", async () => {
    const host = await makeUser();
    const planId = await makePlan(host, { status: "draft" });

    await expect(
      sql`UPDATE plan SET status = 'published', published_at = NULL WHERE id = ${planId}`,
    ).rejects.toThrow(/plan_published_at_chk/);
  });

  it("R2: rejects published_at on a draft", async () => {
    const host = await makeUser();
    const planId = await makePlan(host, { status: "draft" });

    await expect(
      sql`UPDATE plan SET published_at = now() WHERE id = ${planId}`,
    ).rejects.toThrow(/plan_published_at_chk/);
  });

  it("R2: allows published with published_at set together", async () => {
    const host = await makeUser();
    const planId = await makePlan(host, { status: "draft" });

    await sql`UPDATE plan SET status = 'published', published_at = now() WHERE id = ${planId}`;
    const rows = await sql`SELECT status, published_at FROM plan WHERE id = ${planId}`;
    expect(first(rows).status).toBe("published");
    expect(first(rows).published_at).not.toBeNull();
  });

  // ── R2 / RC9: conditional publish is atomic ─────────────────────────────
  it("RC9: two concurrent conditional publishes → exactly one wins", async () => {
    const host = await makeUser();
    const planId = await makePlan(host, { status: "draft" });

    const attempt = () =>
      sql`UPDATE plan
          SET status = 'published', published_at = now(), updated_at = now()
          WHERE id = ${planId} AND status = 'draft'
          RETURNING id`;

    const [a, b] = await Promise.all([attempt(), attempt()]);
    const winners = [...a, ...b].filter((r) => r !== undefined);
    expect(winners).toHaveLength(1);
    expect(a.length + b.length).toBe(1);
  });

  // ── R2: user role check ─────────────────────────────────────────────────
  it("R2: user role accepts only the three allowed values", async () => {
    const email = uniq("role") + "@test.dev";
    const rows = await sql`INSERT INTO "user" (email) VALUES (${email}) RETURNING role`;
    expect(first(rows).role).toBe("user");

    await expect(
      sql`UPDATE "user" SET role = 'superadmin' WHERE email = ${email}`,
    ).rejects.toThrow(/user_role_chk/);
  });

  // ── R2: report table ────────────────────────────────────────────────────
  it("R2: records a report and enforces its status check", async () => {
    const host = await makeUser();
    const reporter = await makeUser();
    const planId = await makePlan(host);

    const reports = await sql`
      INSERT INTO report (reporter_id, plan_id, reason, details)
      VALUES (${reporter}, ${planId}, 'wrong_info', 'زمان اشتباه است') RETURNING id, status`;
    expect(first(reports).status).toBe("open");

    await expect(
      sql`UPDATE report SET status = 'nonsense' WHERE id = ${first(reports).id}`,
    ).rejects.toThrow(/report_status_chk/);
  });

  // ── R2: private plans are invisible to the public discovery query ───────
  it("R2: private plan is not in the public plan listing", async () => {
    const host = await makeUser();
    const pub = await makePlan(host, { status: "published" });
    await sql`UPDATE plan SET visibility = 'private' WHERE id = ${pub}`;

    // The canonical public-discovery predicate (R3 will formalize it):
    const visible = await sql`
      SELECT id FROM plan
      WHERE deleted_at IS NULL AND visibility = 'public'
        AND status IN ('published','full')`;
    expect(visible.some((r) => r.id === pub)).toBe(false);
  });

  // ── PR04: handle is unique, display name may repeat ─────────────────────
  it("PR04: user_handle_uq allows one holder per handle, even when soft-deleted", async () => {
    const a = await makeUser();
    const b = await makeUser();
    const handle = uniq("handle").toLowerCase().replace(/[^a-z0-9_]/g, "_");

    await sql`UPDATE "user" SET handle = ${handle} WHERE id = ${a}`;
    await expect(
      sql`UPDATE "user" SET handle = ${handle} WHERE id = ${b}`,
    ).rejects.toThrow(/user_handle_uq/);

    // Soft-deleting the holder does NOT free the handle (the index covers all rows).
    await sql`UPDATE "user" SET deleted_at = now() WHERE id = ${a}`;
    await expect(
      sql`UPDATE "user" SET handle = ${handle} WHERE id = ${b}`,
    ).rejects.toThrow(/user_handle_uq/);
  });

  // ── PS03/PS04: one passport stamp per (user, plan) ──────────────────────
  it("PS03: passport_stamp PK rejects a duplicate (user, plan) stamp", async () => {
    const host = await makeUser();
    const member = await makeUser();
    const planId = await makePlan(host, { status: "published" });

    await sql`
      INSERT INTO passport_stamp (user_id, plan_id, world)
      VALUES (${member}, ${planId}, 'موسیقی')`;

    await expect(
      sql`INSERT INTO passport_stamp (user_id, plan_id, world)
          VALUES (${member}, ${planId}, 'موسیقی')`,
    ).rejects.toThrow(/passport_stamp_pkey/);
  });

  it("PS04: concurrent «earned» inserts → exactly one stamp row", async () => {
    const host = await makeUser();
    const member = await makeUser();
    const planId = await makePlan(host, { status: "published" });

    const attempt = () =>
      sql`INSERT INTO passport_stamp (user_id, plan_id, world)
          VALUES (${member}, ${planId}, 'موسیقی')
          ON CONFLICT (user_id, plan_id) DO NOTHING
          RETURNING plan_id`;

    const [a, b] = await Promise.all([attempt(), attempt()]);
    expect(a.length + b.length).toBe(1);

    const rows = await sql`
      SELECT plan_id FROM passport_stamp WHERE user_id = ${member} AND plan_id = ${planId}`;
    expect(rows).toHaveLength(1);
  });

  it("PR04: display_name is not unique (two accounts may share a name)", async () => {
    const a = await makeUser();
    const b = await makeUser();
    await sql`UPDATE "user" SET display_name = 'علی' WHERE id = ${a}`;
    await sql`UPDATE "user" SET display_name = 'علی' WHERE id = ${b}`;
    const rows = await sql`SELECT id FROM "user" WHERE display_name = 'علی' AND id IN (${a}, ${b})`;
    expect(rows.length).toBe(2);
  });

  // ── PS04: dual-role membership, single counter bump, idempotent finance ──
  it("PS04: one user may hold BOTH host and participant roles on the same plan", async () => {
    const host = await makeUser();
    const planId = await makePlan(host, { status: "published" });

    await sql`
      INSERT INTO plan_membership (plan_id, user_id, role, status, source, comped_reason)
      VALUES (${planId}, ${host}, 'host', 'confirmed', 'comped', 'dual-role host participation')`;
    await sql`
      INSERT INTO plan_membership (plan_id, user_id, role, status, source, comped_reason)
      VALUES (${planId}, ${host}, 'participant', 'confirmed', 'comped', 'dual-role host participation')`;

    const rows = await sql`
      SELECT role FROM plan_membership WHERE plan_id = ${planId} AND user_id = ${host}`;
    expect(rows.map((r) => r.role).sort()).toEqual(["host", "participant"]);
  });

  it("PS04: a duplicate SAME-role active membership is rejected by membership_one_active", async () => {
    const host = await makeUser();
    const planId = await makePlan(host, { status: "published" });

    await sql`
      INSERT INTO plan_membership (plan_id, user_id, role, status, source, comped_reason)
      VALUES (${planId}, ${host}, 'participant', 'confirmed', 'comped', 'dual-role host participation')`;

    await expect(
      sql`INSERT INTO plan_membership (plan_id, user_id, role, status, source, comped_reason)
          VALUES (${planId}, ${host}, 'participant', 'confirmed', 'comped', 'dual-role host participation')`,
    ).rejects.toThrow(/membership_one_active/);
  });

  it("PS04: guarded seat bump never oversells capacity", async () => {
    const host = await makeUser();
    const planId = await makePlan(host, { status: "published", capacity: 5, seatsTaken: 0 });

    // The guarded conditional UPDATE the usecase runs under the FOR UPDATE lock.
    const bump = () =>
      sql`UPDATE plan SET seats_taken = seats_taken + 1
          WHERE id = ${planId} AND (capacity IS NULL OR seats_taken < capacity)
          RETURNING seats_taken`;

    const [a, b] = await Promise.all([bump(), bump()]);
    expect(a.length + b.length).toBe(2); // both succeed when capacity allows
    const rows = await sql`SELECT seats_taken FROM plan WHERE id = ${planId}`;
    expect(first(rows).seats_taken).toBe(2);

    // At capacity the guarded UPDATE matches zero rows (no oversell).
    await sql`UPDATE plan SET seats_taken = 5 WHERE id = ${planId}`;
    const full = await bump();
    expect(full.length).toBe(0);
  });

  it("PS04: duplicate ledger_entry.reference is rejected (no double financial effect)", async () => {
    const ref = uniq("join");
    await sql`INSERT INTO ledger_entry (reference, memo) VALUES (${ref}, 'payment received')`;
    await expect(
      sql`INSERT INTO ledger_entry (reference, memo) VALUES (${ref}, 'payment received')`,
    ).rejects.toThrow(/ledger_entry_reference_uq/);
  });

  it("PS04: duplicate order.idempotency_key is rejected", async () => {
    const host = await makeUser();
    const member = await makeUser();
    const planId = await makePlan(host, { status: "published" });
    const key = uniq("idem");

    await sql`
      INSERT INTO "order" (plan_id, user_id, amount, idempotency_key)
      VALUES (${planId}, ${member}, 0, ${key})`;
    await expect(
      sql`INSERT INTO "order" (plan_id, user_id, amount, idempotency_key)
          VALUES (${planId}, ${member}, 0, ${key})`,
    ).rejects.toThrow(/order_idempotency_uq/);
  });

  // ── PS05: experience claim (deferred / skipped / earned / revoked) ──────

  it("PS05: a duplicate ACTIVE claim for the same (user, plan) is rejected", async () => {
    const host = await makeUser();
    const member = await makeUser();
    const planId = await makePlan(host, { status: "published" });

    await sql`
      INSERT INTO experience_claim (user_id, plan_id, status, source)
      VALUES (${member}, ${planId}, 'earned', 'self_reported')`;

    await expect(
      sql`INSERT INTO experience_claim (user_id, plan_id, status, source)
          VALUES (${member}, ${planId}, 'earned', 'self_reported')`,
    ).rejects.toThrow(/experience_claim_active_uq/);
  });

  it("PS05: a revoked claim frees the slot so the member can answer again", async () => {
    const host = await makeUser();
    const member = await makeUser();
    const planId = await makePlan(host, { status: "published" });

    await sql`
      INSERT INTO experience_claim (user_id, plan_id, status, source)
      VALUES (${member}, ${planId}, 'earned', 'self_reported')`;
    await sql`
      UPDATE experience_claim SET status = 'revoked', revoked_at = now()
      WHERE user_id = ${member} AND plan_id = ${planId}`;

    // The partial unique index only covers status <> 'revoked' → re-answer OK.
    await sql`
      INSERT INTO experience_claim (user_id, plan_id, status, source)
      VALUES (${member}, ${planId}, 'earned', 'self_reported')`;

    const rows = await sql`
      SELECT status FROM experience_claim
      WHERE user_id = ${member} AND plan_id = ${planId}
      ORDER BY created_at`;
    expect(rows.map((r) => r.status)).toEqual(["revoked", "earned"]);
  });

  it("PS05: concurrent active-claim inserts leave exactly one row", async () => {
    const host = await makeUser();
    const member = await makeUser();
    const planId = await makePlan(host, { status: "published" });

    const insert = () =>
      sql`INSERT INTO experience_claim (user_id, plan_id, status, source)
          VALUES (${member}, ${planId}, 'earned', 'self_reported')
          ON CONFLICT DO NOTHING RETURNING id`;

    const [a, b] = await Promise.all([insert(), insert()]);
    expect(a.length + b.length).toBe(1);

    const rows = await sql`
      SELECT count(*)::int AS n FROM experience_claim
      WHERE user_id = ${member} AND plan_id = ${planId} AND status <> 'revoked'`;
    expect(first(rows).n).toBe(1);
  });

  it("PS05: claim + stamp in one transaction — a failure between them rolls back both", async () => {
    const host = await makeUser();
    const member = await makeUser();
    const planId = await makePlan(host, { status: "published" });

    await expect(
      sql.begin(async (tx) => {
        await tx`
          INSERT INTO experience_claim (user_id, plan_id, status, source)
          VALUES (${member}, ${planId}, 'earned', 'self_reported')`;
        // Simulate a failure between the claim and the stamp write.
        throw new Error("simulated failure between claim and stamp");
      }),
    ).rejects.toThrow(/simulated failure between claim and stamp/);

    const claims = await sql`
      SELECT id FROM experience_claim WHERE user_id = ${member} AND plan_id = ${planId}`;
    const stamps = await sql`
      SELECT user_id FROM passport_stamp WHERE user_id = ${member} AND plan_id = ${planId}`;
    expect(claims.length).toBe(0);
    expect(stamps.length).toBe(0);
  });

  it("PS05: experience_claim rejects an unknown status", async () => {
    const host = await makeUser();
    const member = await makeUser();
    const planId = await makePlan(host, { status: "published" });

    await expect(
      sql`INSERT INTO experience_claim (user_id, plan_id, status, source)
          VALUES (${member}, ${planId}, 'maybe', 'self_reported')`,
    ).rejects.toThrow(/experience_claim_status_chk/);
  });
  // jsonb columns are written as JSON text with an explicit ::jsonb cast.
  // postgres.js 3.4.9's `sql.json()` helper mis-serializes on the prepared
  // statement path (the Bind step receives the raw array), so the invariant
  // tests pass the JSON string and let Postgres parse it.
  const ALLOWLIST_JSON = JSON.stringify(["title"]);
  const CARD_JSON = JSON.stringify({ title: "x" });

  it("PS07: passport_share token_hash is unique (no duplicate share token)", async () => {
    const owner = await makeUser();
    const planId = await makePlan(owner, { status: "published" });
    const hash = uniq("hash");

    await sql`
      INSERT INTO passport_share (user_id, plan_id, token_hash, allowlist, card)
      VALUES (${owner}, ${planId}, ${hash}, ${ALLOWLIST_JSON}::jsonb, ${CARD_JSON}::jsonb)`;

    await expect(
      sql`
        INSERT INTO passport_share (user_id, plan_id, token_hash, allowlist, card)
        VALUES (${owner}, ${planId}, ${hash}, ${ALLOWLIST_JSON}::jsonb, ${CARD_JSON}::jsonb)`,
    ).rejects.toThrow(/passport_share_token_hash_uq/);
  });

  it("PS07: passport_share rejects an unknown user (FK)", async () => {
    const owner = await makeUser();
    const planId = await makePlan(owner, { status: "published" });
    const ghost = "00000000-0000-4000-8000-0000000000ff";

    await expect(
      sql`
        INSERT INTO passport_share (user_id, plan_id, token_hash, allowlist, card)
        VALUES (${ghost}, ${planId}, ${uniq("hash")}, ${ALLOWLIST_JSON}::jsonb, ${CARD_JSON}::jsonb)`,
    ).rejects.toThrow(/passport_share_user_id_user_id_fk/);
  });

  it("PS07: deleting the owner cascades to passport_share", async () => {
    // The plan is hosted by a different user: plan.host_id is RESTRICT, so
    // deleting the host would be blocked by the plan FK before the
    // passport_share cascade is exercised. The share owner is a separate user.
    const host = await makeUser();
    const owner = await makeUser();
    const planId = await makePlan(host, { status: "published" });
    const hash = uniq("hash");
    await sql`
      INSERT INTO passport_share (user_id, plan_id, token_hash, allowlist, card)
      VALUES (${owner}, ${planId}, ${hash}, ${ALLOWLIST_JSON}::jsonb, ${CARD_JSON}::jsonb)`;

    await sql`DELETE FROM "user" WHERE id = ${owner}`;
    const rows = await sql`SELECT id FROM passport_share WHERE token_hash = ${hash}`;
    expect(rows.length).toBe(0);
  });
});
