import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  FIXTURE_SOURCE,
  applyFixtureImport,
  devResetFixtureImport,
  fixtureKey,
  hasImportedFixtures,
  previewFixtureImport,
} from "./fixture-import";
import { demoWeekSeeds } from "../discovery/demo-week";
import { SAMPLE_GROUP_FIXTURES } from "../channel/fixtures";
import {
  devGetPlanBySourceKey,
  devListAllPlans,
  devListDeletedPlans,
  devMarkPlanAdminEdited,
  devSoftDeletePlan,
  devUpdatePlan,
} from "../plan/dev-store";
import { devListChannels, devResetChannels } from "../channel/dev-store";
import { collectDiscoveryPlans } from "../discovery/source";

const NOW = Date.UTC(2026, 11, 7, 10, 0, 0);
const prevDev = process.env.AUTH_DEV_MODE;
const prevEnv = process.env.PLANCHIE_ENV;

beforeEach(() => {
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
  delete process.env.PLANCHIE_ENV;
  // Isolate each case from the global in-memory dev stores.
  const g = globalThis as unknown as { __planchieDevPlanStore?: unknown };
  delete g.__planchieDevPlanStore;
  devResetChannels();
});

afterEach(() => {
  if (prevDev === undefined) delete process.env.AUTH_DEV_MODE;
  else process.env.AUTH_DEV_MODE = prevDev;
  if (prevEnv === undefined) delete process.env.PLANCHIE_ENV;
  else process.env.PLANCHIE_ENV = prevEnv;
});

describe("fixture import — dry run", () => {
  it("classifies every fixture as new and writes nothing", () => {
    const report = previewFixtureImport(NOW);
    expect(report.dryRun).toBe(true);
    expect(report.source).toBe(FIXTURE_SOURCE);
    expect(report.counts.new).toBe(demoWeekSeeds().length + SAMPLE_GROUP_FIXTURES.length);
    expect(report.counts.matched).toBe(0);
    expect(devListAllPlans()).toHaveLength(0);
    expect(devListChannels()).toHaveLength(0);
  });

  it("uses a stable env:source:externalId key, never the title", () => {
    const report = previewFixtureImport(NOW);
    const first = report.rows[0]!;
    expect(first.key).toBe(fixtureKey(report.env, FIXTURE_SOURCE, first.externalId));
    expect(first.key).not.toContain(first.title);
  });
});

describe("fixture import — apply", () => {
  it("creates plans + groups and is idempotent on re-run", () => {
    const first = applyFixtureImport(NOW);
    expect(first.dryRun).toBe(false);
    expect(first.counts.new).toBe(demoWeekSeeds().length + SAMPLE_GROUP_FIXTURES.length);
    expect(devListAllPlans()).toHaveLength(demoWeekSeeds().length);
    expect(devListChannels()).toHaveLength(SAMPLE_GROUP_FIXTURES.length);

    const second = applyFixtureImport(NOW);
    expect(second.counts.new).toBe(0);
    expect(second.counts.matched).toBe(first.counts.new);
    expect(devListAllPlans()).toHaveLength(demoWeekSeeds().length);
    expect(devListChannels()).toHaveLength(SAMPLE_GROUP_FIXTURES.length);
  });

  it("imports plans only when includeGroups is false", () => {
    const report = applyFixtureImport(NOW, { includeGroups: false });
    expect(report.counts.new).toBe(demoWeekSeeds().length);
    expect(devListChannels()).toHaveLength(0);
  });

  it("never imports into a production database", () => {
    process.env.NODE_ENV = "production";
    const report = applyFixtureImport(NOW);
    expect(report.rows).toHaveLength(0);
    expect(devListAllPlans()).toHaveLength(0);
    expect(devListChannels()).toHaveLength(0);
  });

  it("marks imported rows as demo with a stable source key", () => {
    applyFixtureImport(NOW);
    const plans = devListAllPlans();
    expect(plans.every((p) => p.demo === true)).toBe(true);
    expect(plans.every((p) => p.sourceKey !== null)).toBe(true);
    expect(hasImportedFixtures()).toBe(true);
  });
});

describe("fixture import — admin protection", () => {
  it("treats an admin-edited record as a conflict and never overwrites it", () => {
    applyFixtureImport(NOW);
    const seed = demoWeekSeeds()[0]!;
    const key = fixtureKey(previewFixtureImport(NOW).env, FIXTURE_SOURCE, seed.externalId);
    const existing = devGetPlanBySourceKey(key)!;
    devUpdatePlan(existing.id, { title: "عنوان ویرایش‌شده توسط مدیر" });
    devMarkPlanAdminEdited(existing.id);

    const report = applyFixtureImport(NOW);
    const row = report.rows.find((r) => r.key === key)!;
    expect(row.outcome).toBe("conflict");
    expect(devGetPlanBySourceKey(key)!.title).toBe("عنوان ویرایش‌شده توسط مدیر");
  });

  it("skips a soft-deleted record forever (tombstone survives re-seed)", () => {
    applyFixtureImport(NOW);
    const seed = demoWeekSeeds()[0]!;
    const key = fixtureKey(previewFixtureImport(NOW).env, FIXTURE_SOURCE, seed.externalId);
    const existing = devGetPlanBySourceKey(key)!;
    devSoftDeletePlan(existing.id);

    const report = applyFixtureImport(NOW);
    const row = report.rows.find((r) => r.key === key)!;
    expect(row.outcome).toBe("skipped");
    expect(devGetPlanBySourceKey(key)!.deletedAt).not.toBeNull();
    expect(devListDeletedPlans().some((p) => p.id === existing.id)).toBe(true);
  });
});

describe("fixture import — single source of truth", () => {
  it("discovery reads the imported store rows, not a hardcoded array", () => {
    const r = collectDiscoveryPlans({}, NOW);
    expect(r.mode).toBe("demo");
    expect(r.items.length).toBe(demoWeekSeeds().length);
    expect(r.items.every((p) => p.demo === true)).toBe(true);
    expect(r.items.every((p) => p.source === FIXTURE_SOURCE)).toBe(true);
  });

  it("an admin tombstone removes the plan from discovery immediately", () => {
    const before = collectDiscoveryPlans({}, NOW);
    const target = before.items[0]!;
    devSoftDeletePlan(target.id);
    const after = collectDiscoveryPlans({}, NOW);
    expect(after.items.some((p) => p.id === target.id)).toBe(false);
    expect(after.items.length).toBe(before.items.length - 1);
  });

  it("devResetFixtureImport removes every imported row", () => {
    applyFixtureImport(NOW);
    devResetFixtureImport();
    expect(devListAllPlans()).toHaveLength(0);
    expect(devListChannels()).toHaveLength(0);
    expect(hasImportedFixtures()).toBe(false);
  });
});
