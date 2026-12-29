/**
 * Fixture import pipeline (directive §4).
 *
 * Legacy sample content (the demo-week constellation and the sample groups)
 * used to live as hardcoded arrays that the admin panel could never see. This
 * module turns them into real, manageable records in the dev stores with:
 *
 *   - a STABLE key `${env}:${source}:${externalId}` (never the title),
 *   - a dry-run report (new / matched / conflict / skipped / invalid),
 *   - idempotent apply (re-running never duplicates),
 *   - admin-edit protection (a record an admin edited is a conflict, not an
 *     overwrite),
 *   - tombstones (a soft-deleted fixture is skipped forever, so re-seeding
 *     never resurrects it).
 *
 * Dev-only: the stores are in-memory (persisted to a gitignored file) and the
 * whole pipeline is gated by `isDevNoDbMode()`.
 */

import { isDevNoDbMode } from "../dev-mode";
import { demoWeekSeeds, resolveSeedStart } from "../discovery/demo-week";
import {
  devCreatePlan,
  devGetPlanBySourceKey,
  devListAllPlans,
  devListDeletedPlans,
  devRemovePlan,
  type DevPlan,
} from "../plan/dev-store";
import {
  devCreateChannel,
  devListChannels,
  devRemoveChannel,
} from "../channel/dev-store";
import { SAMPLE_GROUP_FIXTURES } from "../channel/fixtures";

export const FIXTURE_SOURCE = "planchie-demo";

/** Stable key: environment + source + external id. Never derived from a title. */
export function fixtureKey(env: string, source: string, externalId: string): string {
  return `${env}:${source}:${externalId}`;
}

export type FixtureOutcome = "new" | "matched" | "conflict" | "skipped" | "invalid";

export interface FixtureReportRow {
  kind: "plan" | "group";
  externalId: string;
  key: string;
  title: string;
  outcome: FixtureOutcome;
  /** Human-readable Persian reason for the outcome. */
  reason_fa: string;
  /** Existing record id when matched/conflict/skipped. */
  existingId?: string;
}

export interface FixtureImportReport {
  asOf: string;
  env: string;
  source: string;
  dryRun: boolean;
  counts: Record<FixtureOutcome, number>;
  rows: FixtureReportRow[];
}

function envLabel(): string {
  return process.env.PLANCHIE_ENV || (process.env.NODE_ENV === "production" ? "prod" : "dev");
}

/** Classify one fixture against the store without writing anything. */
function classifyPlan(
  externalId: string,
  title: string,
  key: string,
): FixtureReportRow {
  const existing = devGetPlanBySourceKey(key);
  if (!existing) {
    return { kind: "plan", externalId, key, title, outcome: "new", reason_fa: "رکورد تازه" };
  }
  if (existing.deletedAt !== null) {
    return {
      kind: "plan",
      externalId,
      key,
      title,
      outcome: "skipped",
      reason_fa: "حذف‌شده توسط مدیر؛ بازتولید نمی‌شود",
      existingId: existing.id,
    };
  }
  if (existing.adminEditedAt !== null) {
    return {
      kind: "plan",
      externalId,
      key,
      title,
      outcome: "conflict",
      reason_fa: "مدیر ویرایش کرده؛ بازنویسی نمی‌شود",
      existingId: existing.id,
    };
  }
  return {
    kind: "plan",
    externalId,
    key,
    title,
    outcome: "matched",
    reason_fa: "از قبل وارد شده",
    existingId: existing.id,
  };
}

function classifyGroup(externalId: string, title: string, key: string, handle: string): FixtureReportRow {
  const existing = devListChannels().find((c) => c.handle === handle);
  if (!existing) {
    return { kind: "group", externalId, key, title, outcome: "new", reason_fa: "رکورد تازه" };
  }
  return {
    kind: "group",
    externalId,
    key,
    title,
    outcome: "matched",
    reason_fa: "از قبل وارد شده",
    existingId: existing.id,
  };
}

function emptyCounts(): Record<FixtureOutcome, number> {
  return { new: 0, matched: 0, conflict: 0, skipped: 0, invalid: 0 };
}

/** Dry-run: classify every fixture, write nothing. */
export function previewFixtureImport(now: number): FixtureImportReport {
  const env = envLabel();
  const rows: FixtureReportRow[] = [];

  for (const seed of demoWeekSeeds()) {
    const key = fixtureKey(env, FIXTURE_SOURCE, seed.externalId);
    rows.push(classifyPlan(seed.externalId, seed.title, key));
  }
  for (const g of SAMPLE_GROUP_FIXTURES) {
    const key = fixtureKey(env, FIXTURE_SOURCE, g.externalId);
    rows.push(classifyGroup(g.externalId, g.name, key, g.handle));
  }

  const counts = emptyCounts();
  for (const r of rows) counts[r.outcome] += 1;

  return {
    asOf: new Date(now).toISOString(),
    env,
    source: FIXTURE_SOURCE,
    dryRun: true,
    counts,
    rows,
  };
}

/**
 * Apply the import. Idempotent: only `new` rows are written; `matched`,
 * `conflict` and `skipped` rows are left untouched. Returns the same report
 * shape with `dryRun: false` and the post-apply outcome per row.
 */
export interface FixtureImportOptions {
  /**
   * Include the sample-group fixtures (default true). The discovery read
   * auto-imports plans only, so a channel store seeded by a test or a user is
   * never polluted by sample groups; the explicit admin import brings them in.
   */
  includeGroups?: boolean;
}

export function applyFixtureImport(
  now: number,
  options: FixtureImportOptions = {},
): FixtureImportReport {
  const includeGroups = options.includeGroups !== false;
  if (!isDevNoDbMode()) {
    // Never import sample data into a production database.
    return {
      asOf: new Date(now).toISOString(),
      env: envLabel(),
      source: FIXTURE_SOURCE,
      dryRun: false,
      counts: emptyCounts(),
      rows: [],
    };
  }

  const env = envLabel();
  const rows: FixtureReportRow[] = [];

  const seeds = demoWeekSeeds();
  for (let i = 0; i < seeds.length; i += 1) {
    const seed = seeds[i]!;
    const key = fixtureKey(env, FIXTURE_SOURCE, seed.externalId);
    const row = classifyPlan(seed.externalId, seed.title, key);
    if (row.outcome === "new") {
      // Same resolver as the demo constellation: a tonight seed lands inside
      // the remaining local day, never at `now` (which would make it live).
      const start = resolveSeedStart(seed, i, now);
      if (start === null) {
        row.outcome = "invalid";
        row.reason_fa = "زمان قابل تعیین نیست؛ امروز جای خالی نمانده";
        rows.push(row);
        continue;
      }
      const created = devCreatePlan({
        hostId: "fixture-host",
        title: seed.title,
        description: seed.summary,
        world: seed.world,
        deliveryMode: seed.delivery,
        visibility: "public",
        priceModel: seed.price,
        joinPolicy: "open",
        hostModel: "individual",
        status: "published",
        capacity: seed.capacity,
        startsAt: new Date(start).toISOString(),
        endsAt: new Date(start + 2 * 3600_000).toISOString(),
        location: {
          venueName: seed.venueName,
          addressBand: seed.addressBand,
          city: "تهران",
          lat: seed.lat,
          lng: seed.lng,
        },
        source: FIXTURE_SOURCE,
        sourceKey: key,
        demo: true,
      });
      // Imported fixtures are published + public so discovery can show them.
      created.publishedAt = new Date(now).toISOString();
      created.seatsTaken = seed.seatsTaken;
      row.existingId = created.id;
    }
    rows.push(row);
  }

  if (includeGroups) {
    for (const g of SAMPLE_GROUP_FIXTURES) {
      const key = fixtureKey(env, FIXTURE_SOURCE, g.externalId);
      const row = classifyGroup(g.externalId, g.name, key, g.handle);
      if (row.outcome === "new") {
        const created = devCreateChannel({
          ownerId: "fixture-host",
          handle: g.handle,
          name: g.name,
          description: g.blurb,
          visibility: "public",
          joinPolicy: "open",
          artChoice: null,
          sourceKey: key,
        });
        row.existingId = created.id;
      }
      rows.push(row);
    }
  }

  const counts = emptyCounts();
  for (const r of rows) counts[r.outcome] += 1;

  return {
    asOf: new Date(now).toISOString(),
    env,
    source: FIXTURE_SOURCE,
    dryRun: false,
    counts,
    rows,
  };
}

/** True when the store already holds imported fixtures (discovery uses them). */
export function hasImportedFixtures(): boolean {
  return devListAllPlans().some((p) => p.sourceKey !== null);
}

/** Imported fixture plans (published + public), for the discovery read path. */
export function listImportedFixturePlans(): DevPlan[] {
  return devListAllPlans().filter((p) => p.sourceKey !== null && p.status === "published");
}

/** Test helper: remove every imported fixture from the plan + channel stores. */
export function devResetFixtureImport(): void {
  for (const p of [...devListAllPlans(), ...devListDeletedPlans()]) {
    if (p.sourceKey !== null) devRemovePlan(p.id);
  }
  for (const c of devListChannels()) {
    if (c.sourceKey) devRemoveChannel(c.id);
  }
}
