import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * SE06 — migration safety contract.
 *
 * Every migration from 0048 onward must be additive, idempotent, carry a
 * revert recipe and a pre-apply conflict report. This test reads the SQL
 * files statically (no database needed) so a regression is caught in CI even
 * before the migration runs.
 */

const MIGRATIONS = join(__dirname, "..", "migrations");

function read(name: string): string {
  return readFileSync(join(MIGRATIONS, name), "utf8");
}

describe("SE06 migration safety", () => {
  it("0051 has a revert recipe, conflict report and idempotent guards", () => {
    const sql = read("0051_se06_reversible_upgrade.sql");
    expect(sql).toMatch(/-- Revert/);
    expect(sql).toMatch(/-- Conflict report/);
    expect(sql).toMatch(/HAVING count\(\*\) > 1/);
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS/);
    expect(sql).toMatch(/CREATE UNIQUE INDEX IF NOT EXISTS/);
    expect(sql).toMatch(/ADD COLUMN IF NOT EXISTS/);
    // Never hard-delete: duplicates are soft-deleted and logged.
    expect(sql).not.toMatch(/DELETE FROM "?occurrence"?/i);
    expect(sql).toMatch(/occurrence_dedupe_log/);
  });

  it("0051 is journaled after 0050", () => {
    const journal = JSON.parse(read("meta/_journal.json")) as {
      entries: { idx: number; tag: string; when: number }[];
    };
    const i50 = journal.entries.findIndex((e) => e.tag === "0050_brand_asset");
    const i51 = journal.entries.findIndex((e) => e.tag === "0051_se06_reversible_upgrade");
    expect(i50).toBeGreaterThanOrEqual(0);
    expect(i51).toBe(i50 + 1);
    expect(journal.entries[i51]!.when).toBeGreaterThan(journal.entries[i50]!.when);
  });

  it("0051 repoints every occurrence child table before soft-deleting", () => {
    const sql = read("0051_se06_reversible_upgrade.sql");
    for (const table of [
      "plan_join_request",
      "ticket",
      "check_in",
      '"order"',
      "experience_rating",
      "organizer_rating",
      "experience_claim",
    ]) {
      expect(sql).toContain(`UPDATE ${table}`);
    }
  });

  it("0051 schema objects exist in the Drizzle schema (no drift)", () => {
    const occurrence = readFileSync(
      join(__dirname, "schema", "occurrence.ts"),
      "utf8",
    );
    const profile = readFileSync(
      join(__dirname, "schema", "user-profile.ts"),
      "utf8",
    );
    expect(occurrence).toContain("occurrence_dedupe_log");
    expect(occurrence).toContain("occurrence_plan_starts_live_uq");
    expect(profile).toContain("legacy_avatar_url");
    expect(profile).toContain("user_profile_avatar_url_chk");
  });

  it("0051 adds a live-occurrence uniqueness backstop", () => {
    const sql = read("0051_se06_reversible_upgrade.sql");
    expect(sql).toContain('CREATE UNIQUE INDEX IF NOT EXISTS "occurrence_plan_starts_live_uq"');
    expect(sql).toContain('WHERE "deleted_at" IS NULL AND "starts_at" IS NOT NULL');
  });

  it("0051 preserves legacy avatar values instead of dropping them", () => {
    const sql = read("0051_se06_reversible_upgrade.sql");
    expect(sql).toContain('ADD COLUMN IF NOT EXISTS "legacy_avatar_url"');
    expect(sql).toContain('SET "legacy_avatar_url" = "avatar_url", "avatar_url" = NULL');
    expect(sql).toContain("user_profile_avatar_url_chk");
  });
});

describe("0054 surprise wheel policy v2 (directive §7.1/§7.3)", () => {
  it("0054 has a revert recipe, conflict report and idempotent guards", () => {
    const sql = read("0054_surprise_wheel_policy_v2.sql");
    expect(sql).toMatch(/-- Revert/);
    expect(sql).toMatch(/-- Conflict report/);
    expect(sql).toMatch(/HAVING count\(\*\) > 1|HAVING placement NOT IN|HAVING design NOT IN/);
    expect(sql).toMatch(/ADD COLUMN IF NOT EXISTS "placements"/);
    expect(sql).toMatch(/ADD COLUMN IF NOT EXISTS "design"/);
    expect(sql).toMatch(/ADD COLUMN IF NOT EXISTS "include_samples"/);
    expect(sql).toMatch(/ADD COLUMN IF NOT EXISTS "placement"/);
    // Safe defaults: samples OFF, both placements on, 12-segment design.
    expect(sql).toContain('DEFAULT false');
    expect(sql).toContain('DEFAULT \'twelve\'');
    expect(sql).toContain('{"home":true,"discover":true}');
    // Never hard-delete.
    expect(sql).not.toMatch(/DELETE FROM/i);
  });

  it("0054 is journaled after 0053", () => {
    const journal = JSON.parse(read("meta/_journal.json")) as {
      entries: { idx: number; tag: string; when: number }[];
    };
    const i53 = journal.entries.findIndex((e) => e.tag === "0053_surprise_wheel");
    const i54 = journal.entries.findIndex((e) => e.tag === "0054_surprise_wheel_policy_v2");
    expect(i53).toBeGreaterThanOrEqual(0);
    expect(i54).toBe(i53 + 1);
    expect(journal.entries[i54]!.when).toBeGreaterThan(journal.entries[i53]!.when);
  });

  it("0054 columns exist in the Drizzle schema (no drift)", () => {
    const schema = readFileSync(join(__dirname, "schema", "surprise-wheel.ts"), "utf8");
    expect(schema).toContain('jsonb("placements")');
    expect(schema).toContain('text("design")');
    expect(schema).toContain('boolean("include_samples")');
    expect(schema).toContain('text("placement")');
  });
});
