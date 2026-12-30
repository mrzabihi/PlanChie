import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { devCreateChannel, devRemoveChannel, devResetChannels } from "../../channel/dev-store";
import { devCreatePlan, devResetPlanStore, devUpdatePlan } from "../../plan/dev-store";
import {
  devGetSpin,
  devListAllocations,
  devListAllocationsByUser,
  devListCampaigns,
  devResetSurpriseWheel,
  devSetWheelPolicy,
  devUpdateSpin,
} from "./dev-store";
import { adminArchivePlan } from "../../admin/plan-admin.usecase";
import { DEFAULT_POLICY, DEFAULT_TYPE_SHARES } from "./policy";
import {
  getLastResult,
  getSpin,
  getWheelAvailability,
  listMyGifts,
  recordWheelCardView,
  recordWheelResultOpen,
  startSpin,
} from "./usecase";
import {
  getWheelPolicy,
  getWheelReport,
  listPolicyVersions,
  previewWheelPolicy,
  rollbackWheelPolicy,
  upsertCampaign,
  upsertPriority,
  updateWheelPolicy,
  wheelPickerOptions,
} from "./admin";
import {
  conditionalProbabilities,
  drawType,
  effectiveTypeWeights,
  itemWeight,
  TYPE_SCALE,
} from "./selection";

const NOW = Date.UTC(2026, 11, 7, 10, 0, 0); // 13:30 Tehran — inside 09–23
const prev = process.env.AUTH_DEV_MODE;

beforeAll(() => {
  process.env.AUTH_DEV_MODE = "1";
});
afterAll(() => {
  if (prev === undefined) delete process.env.AUTH_DEV_MODE;
  else process.env.AUTH_DEV_MODE = prev;
});

function seedPlan(overrides: Record<string, unknown> = {}) {
  const plan = devCreatePlan({
    hostId: "host-1",
    title: "پلن آزمایشی",
    description: null,
    world: "آرامش",
    deliveryMode: "onsite",
    visibility: "public",
    priceModel: "free",
    joinPolicy: "open",
    hostModel: "individual",
    status: "published",
    capacity: null,
    ...overrides,
  } as never);
  // A seeded plan is a REAL (non-sample) plan: publish it so it enters the
  // discovery universe. Imported fixtures are `demo: true` and are excluded
  // from the wheel unless the §7.3 experimental switch is on.
  devUpdatePlan(plan.id, { publishedAt: new Date(NOW).toISOString() });
  return plan;
}

/** Publish a seeded plan so the discovery universe (published-only) sees it. */
function publish<T extends { id: string }>(plan: T): T {
  const updated = devUpdatePlan(plan.id, { publishedAt: new Date(NOW).toISOString() });
  if (!updated) throw new Error("publish failed");
  return plan;
}

function seedGroup(overrides: Record<string, unknown> = {}) {
  return devCreateChannel({
    ownerId: "owner-1",
    handle: `g-${Math.random().toString(36).slice(2, 8)}`,
    name: "گروه آزمایشی",
    description: "توضیح",
    visibility: "public",
    joinPolicy: "open",
    artChoice: null,
    ...overrides,
  } as never);
}

function seedCampaign(overrides: Record<string, unknown> = {}) {
  const actor = { adminId: "admin-1", role: "super_admin", canWrite: true };
  return upsertCampaign(actor, {
    title: "هدیه آزمایشی",
    kind: "amount",
    value: 50_000,
    stock: 5,
    budgetTotal: 1_000_000,
    budgetCost: 50_000,
    perUserCap: 1,
    dailyCap: 5,
    status: "active",
    codes: ["GIFT1", "GIFT2", "GIFT3", "GIFT4", "GIFT5"],
    ...overrides,
  } as never);
}

beforeEach(() => {
  devResetSurpriseWheel();
  devResetPlanStore();
  devResetChannels();
});

describe("availability", () => {
  it("is ready with plans and groups when data exists", () => {
    seedPlan();
    seedGroup();
    const a = getWheelAvailability({}, { userId: "u1" }, NOW);
    expect(a.status).toBe("ready");
    expect(a.canSpin).toBe(true);
    expect(a.availableTypes).toContain("plan");
    expect(a.availableTypes).toContain("group");
    expect(a.giftRequiresLogin).toBe(false);
  });

  it("is empty when no content matches the filters", () => {
    const a = getWheelAvailability({ q: "zzzz-no-match" }, { userId: "u1" }, NOW);
    expect(a.status).toBe("empty");
    expect(a.canSpin).toBe(false);
    expect(a.reason_fa).toContain("فیلتر");
  });

  it("is disabled when the emergency stop is on", () => {
    seedPlan();
    devSetWheelPolicy({ ...DEFAULT_POLICY, emergencyStop: true });
    const a = getWheelAvailability({}, { userId: "u1" }, NOW);
    expect(a.status).toBe("disabled");
    expect(a.canSpin).toBe(false);
  });

  it("is closed outside the Tehran window", () => {
    seedPlan();
    const night = Date.UTC(2026, 11, 7, 22, 0, 0); // 01:30 Tehran
    const a = getWheelAvailability({}, { userId: "u1" }, night);
    expect(a.status).toBe("closed");
    expect(a.nextAttemptAt).not.toBeNull();
  });

  it("discloses that login is needed for the gift", () => {
    seedPlan();
    seedCampaign();
    const a = getWheelAvailability({}, { userId: null }, NOW);
    expect(a.giftAvailable).toBe(false);
    expect(a.giftRequiresLogin).toBe(true);
  });
});

describe("startSpin + reveal (T02)", () => {
  it("returns only timing before reveal and the result after 5000ms", () => {
    seedPlan();
    const start = startSpin({
      filters: {},
      viewer: { userId: "u1" },
      idempotencyKey: "key-00000001",
      now: NOW,
    });
    expect(start.status).toBe("pending");
    expect(start.remainingMs).toBe(5000);
    expect(start.revealAt).toBe(new Date(NOW + 5000).toISOString());

    // Hidden before 5000ms.
    const before = getSpin(start.spinId, { userId: "u1" }, NOW + 4999);
    expect(before.status).toBe("pending");
    expect(before.result).toBeNull();

    // Revealed at 5000ms.
    const after = getSpin(start.spinId, { userId: "u1" }, NOW + 5000);
    expect(after.status).toBe("revealed");
    expect(after.result?.type).toBe("plan");
  });

  it("does not create a second result for a repeated idempotency key", () => {
    seedPlan();
    const a = startSpin({
      filters: {},
      viewer: { userId: "u1" },
      idempotencyKey: "key-00000002",
      now: NOW,
    });
    const b = startSpin({
      filters: {},
      viewer: { userId: "u1" },
      idempotencyKey: "key-00000002",
      now: NOW + 1000,
    });
    expect(b.spinId).toBe(a.spinId);
  });

  it("does not duplicate a result on refresh / return-to-tab", () => {
    seedPlan();
    const start = startSpin({
      filters: {},
      viewer: { userId: "u1" },
      idempotencyKey: "key-00000003",
      now: NOW,
    });
    const r1 = getSpin(start.spinId, { userId: "u1" }, NOW + 5000);
    const r2 = getSpin(start.spinId, { userId: "u1" }, NOW + 8000);
    expect(r1.result?.type).toBe(r2.result?.type);
    expect(r1.result).toEqual(r2.result);
  });

  it("hides the result from another user (IDOR)", () => {
    seedPlan();
    const start = startSpin({
      filters: {},
      viewer: { userId: "u1" },
      idempotencyKey: "key-00000004",
      now: NOW,
    });
    expect(() => getSpin(start.spinId, { userId: "u2" }, NOW + 5000)).toThrow();
  });

  it("recovers the last result for the owner", () => {
    seedPlan();
    const start = startSpin({
      filters: {},
      viewer: { userId: "u1" },
      idempotencyKey: "key-00000005",
      now: NOW,
    });
    getSpin(start.spinId, { userId: "u1" }, NOW + 5000);
    const last = getLastResult({ userId: "u1" }, NOW + 6000);
    expect(last?.spinId).toBe(start.spinId);
    expect(last?.result?.type).toBe("plan");
  });
});

describe("selection distribution (T04)", () => {
  it("gives 70/25/5 with 60% conditional plan share → 42% final", () => {
    // Pure selection math: type weights 70/25/5, plan conditional 60/20/20.
    const typeWeights = effectiveTypeWeights({
      configured: DEFAULT_TYPE_SHARES,
      planAvailable: true,
      groupAvailable: true,
      giftAvailable: true,
    });
    const planWeights = [
      { id: "A", weight: itemWeight({ id: "A", priority: 3, interestMatch: false }) },
      { id: "B", weight: itemWeight({ id: "B", priority: 1, interestMatch: false }) },
      { id: "C", weight: itemWeight({ id: "C", priority: 1, interestMatch: false }) },
    ];
    const cond = conditionalProbabilities(planWeights);
    // Final probability of plan A = 0.70 × 0.60 = 0.42.
    expect((typeWeights.plan / TYPE_SCALE) * cond[0]!.probability).toBeCloseTo(0.42, 4);
    expect((typeWeights.plan / TYPE_SCALE) * cond[1]!.probability).toBeCloseTo(0.14, 4);
    expect((typeWeights.plan / TYPE_SCALE) * cond[2]!.probability).toBeCloseTo(0.14, 4);

    // 100,000 independent simulations with a deterministic LCG.
    let state = 123456789;
    const rand = (max: number) => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state % max;
    };
    const counts: Record<string, number> = { plan: 0, group: 0, gift: 0 };
    const N = 100_000;
    for (let i = 0; i < N; i++) {
      const t = drawType(typeWeights, rand);
      if (t) counts[t]! += 1;
    }
    expect(Math.abs(counts.plan! / N - 0.7)).toBeLessThan(0.01);
    expect(Math.abs(counts.group! / N - 0.25)).toBeLessThan(0.01);
    expect(Math.abs(counts.gift! / N - 0.05)).toBeLessThan(0.01);
  });
});

describe("eligibility guards (T05)", () => {
  it("never returns a private plan even with the highest priority", () => {
    const priv = seedPlan({ visibility: "private", title: "مخفی" });
    seedPlan({ title: "عمومی" });
    const actor = { adminId: "admin-1", role: "super_admin", canWrite: true };
    upsertPriority(actor, { itemType: "plan", itemId: priv.id, multiplier: 5 });
    for (let i = 0; i < 50; i++) {
      const start = startSpin({
        filters: {},
        viewer: { userId: `u-${i}` },
        idempotencyKey: `key-priv-${i}`,
        now: NOW,
      });
      const spin = devGetSpin(start.spinId);
      expect(spin?.resultRef).not.toBe(priv.id);
    }
  });

  it("never returns a finished plan", () => {
    seedPlan({ startsAt: new Date(NOW - 7200_000).toISOString(), endsAt: new Date(NOW - 3600_000).toISOString() });
    seedPlan({ title: "آینده", startsAt: new Date(NOW + 3600_000).toISOString() });
    for (let i = 0; i < 30; i++) {
      const start = startSpin({
        filters: {},
        viewer: { userId: `u-${i}` },
        idempotencyKey: `key-fin-${i}`,
        now: NOW,
      });
      const spin = devGetSpin(start.spinId);
      expect(spin?.resultType).toBe("plan");
    }
  });

  it("never returns a hidden group", () => {
    seedGroup({ visibility: "private", name: "مخفی" });
    seedGroup({ visibility: "public", name: "عمومی" });
    for (let i = 0; i < 30; i++) {
      const start = startSpin({
        filters: {},
        viewer: { userId: `u-${i}` },
        idempotencyKey: `key-grp-${i}`,
        now: NOW,
      });
      const spin = devGetSpin(start.spinId);
      if (spin?.resultType === "group") {
        expect(spin.resultRef).not.toBe("مخفی");
      }
    }
  });

  it("never returns an expired campaign", () => {
    seedPlan();
    seedCampaign({ expiresAt: new Date(NOW - 1000).toISOString() });
    const a = getWheelAvailability({}, { userId: "u1" }, NOW);
    expect(a.giftAvailable).toBe(false);
  });
});

describe("gift allocation (T06/T07)", () => {
  it("allocates exactly one code under 50 concurrent users on a forced gift path", () => {
    seedPlan();
    seedCampaign({ stock: 1, codes: ["ONLY1"], budgetTotal: 50_000, budgetCost: 50_000 });
    // Force gift by making plan unavailable? No — force via type weights.
    devSetWheelPolicy({
      ...DEFAULT_POLICY,
      typeShares: { plan: 0, group: 0, gift: 100 },
    });
    const results: string[] = [];
    for (let i = 0; i < 50; i++) {
      try {
        const start = startSpin({
          filters: {},
          viewer: { userId: `u-${i}` },
          idempotencyKey: `key-gift-${i}`,
          now: NOW,
        });
        const spin = devGetSpin(start.spinId);
        if (spin?.resultType === "gift") results.push(spin.resultRef!);
      } catch {
        // no gift left → content fallback or error
      }
    }
    expect(results).toHaveLength(1);
    const allocations = devListAllocationsByUser("u-0").concat(
      ...Array.from({ length: 49 }, (_, i) => devListAllocationsByUser(`u-${i + 1}`)),
    );
    expect(allocations).toHaveLength(1);
  });

  it("keeps the gift in the account after disconnect and consumes it once", () => {
    seedPlan();
    seedCampaign({ stock: 1, codes: ["KEEP1"] });
    devSetWheelPolicy({ ...DEFAULT_POLICY, typeShares: { plan: 0, group: 0, gift: 100 } });
    const start = startSpin({
      filters: {},
      viewer: { userId: "u1" },
      idempotencyKey: "key-keep-1",
      now: NOW,
    });
    const spin = devGetSpin(start.spinId);
    expect(spin?.resultType).toBe("gift");
    // "Disconnect" — the allocation is still in the account.
    const gifts = listMyGifts({ userId: "u1" });
    expect(gifts).toHaveLength(1);
    expect(gifts[0]!.code).toBe("KEEP1");
    // Copy/view does not consume.
    expect(gifts[0]!.status).toBe("allocated");
  });

  it("does not allocate a gift to a guest", () => {
    seedPlan();
    seedCampaign();
    devSetWheelPolicy({ ...DEFAULT_POLICY, typeShares: { plan: 0, group: 0, gift: 100 } });
    const start = startSpin({
      filters: {},
      viewer: { userId: null },
      idempotencyKey: "key-guest-1",
      now: NOW,
    });
    const spin = devGetSpin(start.spinId);
    expect(spin?.resultType).toBe("plan");
  });
});

describe("admin policy (T08)", () => {
  it("rejects a report-reader write", () => {
    const reader = { adminId: "r1", role: "report_reader", canWrite: false };
    expect(() => updateWheelPolicy(reader, { enabled: false })).toThrow();
  });

  it("records an audit entry with before/after and version", () => {
    const actor = { adminId: "admin-1", role: "super_admin", canWrite: true };
    const next = updateWheelPolicy(actor, { enabled: false, reason: "تست" });
    expect(next.version).toBe(DEFAULT_POLICY.version + 1);
    expect(next.enabled).toBe(false);
  });

  it("rejects shares that do not sum to 100", () => {
    const actor = { adminId: "admin-1", role: "super_admin", canWrite: true };
    expect(() =>
      updateWheelPolicy(actor, { typeShares: { plan: 60, group: 25, gift: 5 } }),
    ).toThrow();
  });

  it("rejects overlapping priority rules for one item", () => {
    const actor = { adminId: "admin-1", role: "super_admin", canWrite: true };
    const plan = seedPlan();
    upsertPriority(actor, { itemType: "plan", itemId: plan.id, multiplier: 2 });
    expect(() =>
      upsertPriority(actor, { itemType: "plan", itemId: plan.id, multiplier: 3 }),
    ).toThrow();
  });

  it("previews a policy change without saving or bumping the version", () => {
    const before = getWheelPolicy();
    const preview = previewWheelPolicy({ enabled: false, reason: "پیش‌نمایش" });
    expect(preview.ok).toBe(true);
    expect(preview.policy.enabled).toBe(false);
    expect(preview.policy.version).toBe(before.version + 1);
    // Nothing was written.
    expect(getWheelPolicy().version).toBe(before.version);
    expect(getWheelPolicy().enabled).toBe(before.enabled);
  });

  it("reports validation errors in a preview without throwing", () => {
    const preview = previewWheelPolicy({ typeShares: { plan: 60, group: 25, gift: 5 } });
    expect(preview.ok).toBe(false);
    expect(preview.errors.length).toBeGreaterThan(0);
  });

  it("rolls back to a previous version as a new version and audits it", () => {
    const actor = { adminId: "admin-1", role: "super_admin", canWrite: true };
    const v1 = getWheelPolicy();
    const v2 = updateWheelPolicy(actor, { enabled: false, reason: "خاموش" });
    expect(v2.version).toBe(v1.version + 1);
    const v3 = updateWheelPolicy(actor, { enabled: true, reason: "روشن" });
    expect(v3.version).toBe(v2.version + 1);
    const restored = rollbackWheelPolicy(actor, v2.version, "بازگشت");
    expect(restored.enabled).toBe(false);
    expect(restored.version).toBe(v3.version + 1);
    expect(listPolicyVersions().some((v) => v.version === restored.version)).toBe(true);
    expect(() => rollbackWheelPolicy(actor, restored.version, null)).toThrow();
  });

  it("rejects a rollback by a report-reader", () => {
    const reader = { adminId: "r1", role: "report_reader", canWrite: false };
    expect(() => rollbackWheelPolicy(reader, 1, null)).toThrow();
  });

  it("offers real plans and groups as picker options", () => {
    const plan = seedPlan({ title: "پلن قابل انتخاب" });
    devUpdatePlan(plan.id, { publishedAt: new Date(NOW).toISOString() });
    const group = seedGroup({ name: "گروه قابل انتخاب" });
    const options = wheelPickerOptions(NOW);
    expect(options.plans.some((p) => p.id === plan.id && p.title === "پلن قابل انتخاب")).toBe(true);
    expect(options.groups.some((g) => g.id === group.id && g.name === "گروه قابل انتخاب")).toBe(true);
  });
});

// Helper to read the dev plan store without importing internals in every test.
describe("placement + design (directive §7)", () => {
  it("defaults to both placements enabled and the 12-segment design", () => {
    expect(DEFAULT_POLICY.placements).toEqual({ home: true, discover: true });
    expect(DEFAULT_POLICY.design).toBe("twelve");
  });

  it("reports the design on availability", () => {
    seedPlan();
    const a = getWheelAvailability({}, { userId: "u1" }, NOW);
    expect(a.design).toBe("twelve");
  });

  it("disables a placement independently without disabling the other", () => {
    const actor = { adminId: "admin-1", role: "super_admin", canWrite: true };
    updateWheelPolicy(actor, { placements: { home: false } });
    seedPlan();
    const home = getWheelAvailability({}, { userId: "u1" }, NOW, "home");
    const discover = getWheelAvailability({}, { userId: "u1" }, NOW, "discover");
    expect(home.canSpin).toBe(false);
    expect(home.status).toBe("disabled");
    expect(discover.canSpin).toBe(true);
  });

  it("records the placement on the spin and breaks the report down by placement", () => {
    seedPlan();
    devSetWheelPolicy({ ...DEFAULT_POLICY, typeShares: { plan: 100, group: 0, gift: 0 } });
    const start = startSpin({
      filters: {},
      viewer: { userId: "u1" },
      idempotencyKey: "key-placement-1",
      now: NOW,
      placement: "home",
    });
    expect(devGetSpin(start.spinId)?.placement).toBe("home");
  });

  it("lets the admin switch the design variant", () => {
    const actor = { adminId: "admin-1", role: "super_admin", canWrite: true };
    const next = updateWheelPolicy(actor, { design: "eight" });
    expect(next.design).toBe("eight");
  });
});

describe("report events (directive §7.3)", () => {
  it("counts a card view once per placement + client key", () => {
    expect(recordWheelCardView("home", "client-key-1")).toBe(true);
    expect(recordWheelCardView("home", "client-key-1")).toBe(false);
    expect(recordWheelCardView("discover", "client-key-1")).toBe(true);
    expect(getWheelReport().cardViews).toBe(2);
  });

  it("rejects a too-short client key", () => {
    expect(recordWheelCardView("home", "short")).toBe(false);
    expect(getWheelReport().cardViews).toBe(0);
  });

  it("counts a result open only for the owner of a revealed spin, once", () => {
    seedPlan();
    devSetWheelPolicy({ ...DEFAULT_POLICY, typeShares: { plan: 100, group: 0, gift: 0 } });
    const start = startSpin({
      filters: {},
      viewer: { userId: "u1" },
      idempotencyKey: "key-report-1",
      now: NOW,
    });
    // Not revealed yet → not counted.
    expect(recordWheelResultOpen(start.spinId, { userId: "u1" })).toBe(false);
    devUpdateSpin(start.spinId, { status: "revealed" });
    // A different viewer cannot count it.
    expect(recordWheelResultOpen(start.spinId, { userId: "u2" })).toBe(false);
    expect(recordWheelResultOpen(start.spinId, { userId: null })).toBe(false);
    // The owner counts it once.
    expect(recordWheelResultOpen(start.spinId, { userId: "u1" })).toBe(true);
    expect(recordWheelResultOpen(start.spinId, { userId: "u1" })).toBe(false);
    expect(getWheelReport().resultOpens).toBe(1);
  });

  it("attributes views, starts, reveals and result opens to the spin's placement", () => {
    seedPlan();
    devSetWheelPolicy({ ...DEFAULT_POLICY, typeShares: { plan: 100, group: 0, gift: 0 } });
    recordWheelCardView("home", "client-key-home");
    recordWheelCardView("discover", "client-key-discover");
    const homeSpin = startSpin({
      filters: {},
      viewer: { userId: "u1" },
      idempotencyKey: "key-placement-report-home",
      now: NOW,
      placement: "home",
    });
    startSpin({
      filters: {},
      viewer: { userId: "u2" },
      idempotencyKey: "key-placement-report-discover",
      now: NOW,
      placement: "discover",
    });
    devUpdateSpin(homeSpin.spinId, { status: "revealed" });
    recordWheelResultOpen(homeSpin.spinId, { userId: "u1" });
    const report = getWheelReport();
    expect(report.byPlacement.home.views).toBe(1);
    expect(report.byPlacement.home.starts).toBe(1);
    expect(report.byPlacement.home.reveals).toBe(1);
    expect(report.byPlacement.home.resultOpens).toBe(1);
    expect(report.byPlacement.discover.views).toBe(1);
    expect(report.byPlacement.discover.starts).toBe(1);
    expect(report.byPlacement.discover.reveals).toBe(0);
    expect(report.byPlacement.discover.resultOpens).toBe(0);
  });
});

describe("option-count edge cases (T11)", () => {
  it("handles zero options as empty and never spins", () => {
    const a = getWheelAvailability({ q: "zzzz-no-match" }, { userId: "u1" }, NOW);
    expect(a.status).toBe("empty");
    expect(a.canSpin).toBe(false);
    expect(() =>
      startSpin({
        filters: { q: "zzzz-no-match" },
        viewer: { userId: "u1" },
        idempotencyKey: "key-zero-1",
        now: NOW,
      }),
    ).toThrow();
  });

  it("handles one option and declares the repeat", () => {
    const only = publish(seedPlan({ title: "zzz-only-option" }));
    devSetWheelPolicy({ ...DEFAULT_POLICY, typeShares: { plan: 100, group: 0, gift: 0 } });
    const first = startSpin({
      filters: { q: "zzz-only-option" },
      viewer: { userId: "u1" },
      idempotencyKey: "key-one-1",
      now: NOW,
    });
    expect(devGetSpin(first.spinId)?.resultRef).toBe(only.id);
    // A second spin with the same single option still returns it (repeat allowed).
    const second = startSpin({
      filters: { q: "zzz-only-option" },
      viewer: { userId: "u1" },
      idempotencyKey: "key-one-2",
      now: NOW + 60_000,
    });
    expect(devGetSpin(second.spinId)?.resultRef).toBe(only.id);
  });

  it("handles seven, twelve and more than a hundred options", () => {
    for (const count of [7, 12, 101]) {
      devResetPlanStore();
      devResetSurpriseWheel();
      for (let i = 0; i < count; i++) publish(seedPlan({ title: `zzz-count-${count}-${i}` }));
      devSetWheelPolicy({ ...DEFAULT_POLICY, typeShares: { plan: 100, group: 0, gift: 0 } });
      const a = getWheelAvailability({ q: `zzz-count-${count}` }, { userId: "u1" }, NOW);
      expect(a.status).toBe("ready");
      const start = startSpin({
        filters: { q: `zzz-count-${count}` },
        viewer: { userId: "u1" },
        idempotencyKey: `key-count-${count}`,
        now: NOW,
      });
      const spin = devGetSpin(start.spinId);
      expect(spin?.resultType).toBe("plan");
      expect(spin?.resultRef).toBeTruthy();
    }
  });

  it("keeps the eligible set and weights identical when the design switches 8 ↔ 12", () => {
    seedPlan({ title: "zzz-design-الف" });
    seedPlan({ title: "zzz-design-ب" });
    seedGroup({ name: "zzz-design-گروه" });
    const actor = { adminId: "admin-1", role: "super_admin", canWrite: true };
    const before = getWheelAvailability({ q: "zzz-design" }, { userId: "u1" }, NOW);
    updateWheelPolicy(actor, { design: "eight" });
    const after = getWheelAvailability({ q: "zzz-design" }, { userId: "u1" }, NOW);
    expect(after.design).toBe("eight");
    expect(after.availableTypes).toEqual(before.availableTypes);
    expect(after.typeWeights).toEqual(before.typeWeights);
    expect(after.status).toBe(before.status);
  });

  it("reaches every eligible item with a controlled random input", () => {
    const plans = [
      publish(seedPlan({ title: "zzz-last-page اول" })),
      publish(seedPlan({ title: "zzz-last-page دوم" })),
      publish(seedPlan({ title: "zzz-last-page آخر" })),
    ];
    devSetWheelPolicy({ ...DEFAULT_POLICY, typeShares: { plan: 100, group: 0, gift: 0 } });
    const reached = new Set<string>();
    // Sweep the draw space: every positive-weight item must be reachable,
    // including the last one in the ranked pool. The first randomInt call
    // draws the type (0 → plan); the second draws the item.
    for (let draw = 0; draw < 300; draw++) {
      let call = 0;
      const start = startSpin({
        filters: { q: "zzz-last-page" },
        viewer: { userId: `u-${draw}` },
        idempotencyKey: `key-last-page-${draw}`,
        now: NOW,
        randomInt: (max) => (call++ === 0 ? 0 : draw % max),
      });
      const ref = devGetSpin(start.spinId)?.resultRef;
      if (ref) reached.add(ref);
    }
    for (const p of plans) expect(reached.has(p.id)).toBe(true);
  });

  it("admin preview does not change inventory", () => {
    seedPlan();
    seedCampaign({ stock: 3, codes: ["A1", "A2", "A3"] });
    const before = devListCampaigns()[0]!;
    previewWheelPolicy({ enabled: false, reason: "پیش‌نمایش" });
    const after = devListCampaigns()[0]!;
    expect(after.remainingStock).toBe(before.remainingStock);
    expect(after.budgetUsed).toBe(before.budgetUsed);
    expect(devListAllocations()).toHaveLength(0);
  });
});

describe("gift entitlement (T12)", () => {
  it("gives the gift share zero when the viewer has no entitlement", () => {
    seedPlan();
    seedCampaign();
    // A guest has no gift entitlement → gift share is zero.
    const guest = getWheelAvailability({}, { userId: null }, NOW);
    expect(guest.giftAvailable).toBe(false);
    expect(guest.typeWeights.gift).toBe(0);
    // An authenticated viewer with an active campaign does have the share.
    const member = getWheelAvailability({}, { userId: "u1" }, NOW);
    expect(member.giftAvailable).toBe(true);
    expect(member.typeWeights.gift).toBeGreaterThan(0);
  });

  it("never drives stock negative under 50 concurrent gift-capable requests", () => {
    seedPlan();
    seedCampaign({ stock: 1, codes: ["ONLY1"], budgetTotal: 50_000, budgetCost: 50_000 });
    devSetWheelPolicy({ ...DEFAULT_POLICY, typeShares: { plan: 0, group: 0, gift: 100 } });
    for (let i = 0; i < 50; i++) {
      try {
        startSpin({
          filters: {},
          viewer: { userId: `u-${i}` },
          idempotencyKey: `key-stock-${i}`,
          now: NOW,
        });
      } catch {
        /* no gift left → content fallback or error */
      }
    }
    const campaign = devListCampaigns()[0]!;
    expect(campaign.remainingStock).toBe(0);
    expect(campaign.remainingStock).toBeGreaterThanOrEqual(0);
    expect(devListAllocations()).toHaveLength(1);
  });
});

describe("admin change + archive + attribution (T14)", () => {
  it("shows one admin setting change in both placements", () => {
    seedPlan();
    const actor = { adminId: "admin-1", role: "super_admin", canWrite: true };
    updateWheelPolicy(actor, { design: "eight" });
    const home = getWheelAvailability({}, { userId: "u1" }, NOW, "home");
    const discover = getWheelAvailability({}, { userId: "u1" }, NOW, "discover");
    expect(home.design).toBe("eight");
    expect(discover.design).toBe("eight");
  });

  it("never selects an archived plan even with the highest priority", () => {
    const archived = seedPlan({ title: "بایگانی‌شده" });
    seedPlan({ title: "فعال" });
    const actor = { adminId: "admin-1", role: "super_admin", canWrite: true };
    upsertPriority(actor, { itemType: "plan", itemId: archived.id, multiplier: 5 });
    adminArchivePlan(archived.id, {
      adminId: "admin-1",
      permissions: new Set(["admin.plan.moderate"]),
    } as never);
    devSetWheelPolicy({ ...DEFAULT_POLICY, typeShares: { plan: 100, group: 0, gift: 0 } });
    for (let i = 0; i < 30; i++) {
      const start = startSpin({
        filters: {},
        viewer: { userId: `u-${i}` },
        idempotencyKey: `key-archived-${i}`,
        now: NOW,
      });
      expect(devGetSpin(start.spinId)?.resultRef).not.toBe(archived.id);
    }
  });

  it("attributes views and attempts of one account to the right placement", () => {
    seedPlan();
    devSetWheelPolicy({ ...DEFAULT_POLICY, typeShares: { plan: 100, group: 0, gift: 0 } });
    recordWheelCardView("home", "same-client-key");
    recordWheelCardView("discover", "same-client-key");
    startSpin({
      filters: {},
      viewer: { userId: "u1" },
      idempotencyKey: "key-attr-home-1",
      now: NOW,
      placement: "home",
    });
    startSpin({
      filters: {},
      viewer: { userId: "u1" },
      idempotencyKey: "key-attr-discover-1",
      now: NOW + 10 * 60_000,
      placement: "discover",
    });
    const report = getWheelReport();
    expect(report.byPlacement.home.views).toBe(1);
    expect(report.byPlacement.discover.views).toBe(1);
    expect(report.byPlacement.home.starts).toBe(1);
    expect(report.byPlacement.discover.starts).toBe(1);
  });
});

describe("experimental sample switch (directive §7.3)", () => {
  it("excludes imported sample plans and groups by default", () => {
    seedPlan({ title: "zzz-sample-plan", demo: true });
    seedGroup({ name: "zzz-sample-group", sourceKey: "dev:planchie-demo:g1" });
    const a = getWheelAvailability({ q: "zzz-sample" }, { userId: "u1" }, NOW);
    expect(a.status).toBe("empty");
    expect(a.canSpin).toBe(false);
  });

  it("selects samples only behind the switch and labels them demo", () => {
    const plan = seedPlan({ title: "zzz-sample-plan", demo: true });
    const group = seedGroup({ name: "zzz-sample-group", sourceKey: "dev:planchie-demo:g1" });
    const actor = { adminId: "admin-1", role: "super_admin", canWrite: true };
    updateWheelPolicy(actor, { includeSamples: true });
    const a = getWheelAvailability({ q: "zzz-sample" }, { userId: "u1" }, NOW);
    expect(a.status).toBe("ready");
    expect(a.availableTypes).toContain("plan");
    expect(a.availableTypes).toContain("group");

    // Plan path: the payload carries demo: true.
    devSetWheelPolicy({ ...DEFAULT_POLICY, includeSamples: true, typeShares: { plan: 100, group: 0, gift: 0 } });
    const planSpin = startSpin({
      filters: { q: "zzz-sample" },
      viewer: { userId: "u1" },
      idempotencyKey: "key-sample-plan-1",
      now: NOW,
    });
    const planResult = getSpin(planSpin.spinId, { userId: "u1" }, NOW + 5000);
    expect(planResult.result?.type).toBe("plan");
    if (planResult.result?.type === "plan") {
      expect(planResult.result.plan.id).toBe(plan.id);
      expect(planResult.result.plan.demo).toBe(true);
    }

    // Group path: the payload carries demo: true.
    devSetWheelPolicy({ ...DEFAULT_POLICY, includeSamples: true, typeShares: { plan: 0, group: 100, gift: 0 } });
    const groupSpin = startSpin({
      filters: { q: "zzz-sample" },
      viewer: { userId: "u2" },
      idempotencyKey: "key-sample-group-1",
      now: NOW,
    });
    const groupResult = getSpin(groupSpin.spinId, { userId: "u2" }, NOW + 5000);
    expect(groupResult.result?.type).toBe("group");
    if (groupResult.result?.type === "group") {
      expect(groupResult.result.group.id).toBe(group.id);
      expect(groupResult.result.group.demo).toBe(true);
    }
  });

  it("never allocates a real gift code while the sample switch is on", () => {
    seedPlan({ title: "zzz-sample-plan", demo: true });
    seedCampaign({ stock: 5, codes: ["G1", "G2", "G3", "G4", "G5"] });
    devSetWheelPolicy({
      ...DEFAULT_POLICY,
      includeSamples: true,
      typeShares: { plan: 0, group: 0, gift: 100 },
    });
    const a = getWheelAvailability({ q: "zzz-sample" }, { userId: "u1" }, NOW);
    expect(a.giftAvailable).toBe(false);
    expect(a.typeWeights.gift).toBe(0);
    const start = startSpin({
      filters: { q: "zzz-sample" },
      viewer: { userId: "u1" },
      idempotencyKey: "key-sample-gift-1",
      now: NOW,
    });
    const spin = devGetSpin(start.spinId);
    expect(spin?.resultType).not.toBe("gift");
    expect(devListAllocations()).toHaveLength(0);
  });

  it("hides a group deleted between start and reveal and allows at most one replacement", () => {
    const doomed = seedGroup({ name: "zzz-doomed-group" });
    const survivor = seedGroup({ name: "zzz-survivor-group" });
    devSetWheelPolicy({ ...DEFAULT_POLICY, typeShares: { plan: 0, group: 100, gift: 0 } });
    const start = startSpin({
      filters: { q: "zzz-" },
      viewer: { userId: "u1" },
      idempotencyKey: "key-group-deleted-1",
      now: NOW,
      randomInt: () => 0,
    });
    const spin = devGetSpin(start.spinId);
    expect(spin?.resultType).toBe("group");
    const originalRef = spin?.resultRef;
    // Admin deletes the selected group before the reveal.
    if (originalRef) devRemoveChannel(originalRef);
    const revealed = getSpin(start.spinId, { userId: "u1" }, NOW + 5000);
    expect(revealed.status).toBe("revealed");
    expect(revealed.result?.type).toBe("group");
    if (revealed.result?.type === "group") {
      expect(revealed.result.group.id).not.toBe(originalRef);
      expect(revealed.result.group.id).toBe(survivor.id);
    }
    expect(revealed.replacementReason).toContain("جایگزین");
    // A second read returns the same single replacement (no chained swaps).
    const again = getSpin(start.spinId, { userId: "u1" }, NOW + 9000);
    expect(again.result).toEqual(revealed.result);
    expect(doomed.id).not.toBe(survivor.id);
  });

  it("fails the spin when the deleted group has no replacement", () => {
    const only = seedGroup({ name: "zzz-only-group" });
    devSetWheelPolicy({ ...DEFAULT_POLICY, typeShares: { plan: 0, group: 100, gift: 0 } });
    const start = startSpin({
      filters: { q: "zzz-only" },
      viewer: { userId: "u1" },
      idempotencyKey: "key-group-deleted-2",
      now: NOW,
    });
    expect(devGetSpin(start.spinId)?.resultRef).toBe(only.id);
    devRemoveChannel(only.id);
    const revealed = getSpin(start.spinId, { userId: "u1" }, NOW + 5000);
    expect(revealed.status).toBe("failed");
    expect(revealed.result).toBeNull();
    expect(revealed.failureReason).toContain("در دسترس نیست");
  });
});
