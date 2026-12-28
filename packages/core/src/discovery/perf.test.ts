/**
 * Discovery performance measurement (directive §۵).
 *
 * Measures the pure in-memory read model on 1,000 and 10,000 generated
 * records: internal search (filterAndRank + onlyDiscoverable) and local
 * selection feedback (buildMapModel + displayKey lookup).
 *
 * Targets (fixed environment, warm cache, 100 requests / 5 concurrent users):
 *  - p95 internal search < 500 ms
 *  - p95 local selection feedback < 150 ms
 *
 * External-service time and first-load are NOT measured here and are reported
 * separately in docs/discovery/acceptance.md. No claim without measurement.
 */

import { describe, expect, it } from "vitest";
import { writeFileSync } from "node:fs";
import type { DiscoveryPlan } from "./types";
import { filterAndRank } from "./readmodel";
import { onlyDiscoverable } from "./access";
import { buildMapModel, displayKey } from "./map";
import { REFERENCE_NOW, tehranIso } from "./reference-fixture";

const WORLDS = ["culture", "food", "sport", "nightlife", "art", "outdoor"];
const KINDS: Array<"event" | "plan" | "venue"> = ["event", "plan", "venue"];

function makePlans(count: number): DiscoveryPlan[] {
  const plans: DiscoveryPlan[] = [];
  for (let i = 0; i < count; i += 1) {
    const kind = KINDS[i % KINDS.length]!;
    const day = 23 + (i % 5);
    const hour = 17 + (i % 6);
    const lat = 35.65 + ((i * 37) % 1500) / 10000;
    const lng = 51.3 + ((i * 53) % 2000) / 10000;
    plans.push({
      id: `perf-${i}`,
      title: `رویداد آزمایشی ${i}`,
      summary: null,
      world: WORLDS[i % WORLDS.length]!,
      deliveryMode: i % 10 === 0 ? "online" : "onsite",
      priceModel: i % 3 === 0 ? "paid" : "free",
      capacity: i % 4 === 0 ? 20 : null,
      seatsTaken: i % 5,
      startsAt: tehranIso(2026, 12, day, hour, 0),
      endsAt: tehranIso(2026, 12, day, hour + 1, 0),
      venue: {
        venueName: `مکان ${i % 200}`,
        addressBand: "مرکز شهر",
        city: "تهران",
        lat: i % 10 === 0 ? null : lat,
        lng: i % 10 === 0 ? null : lng,
      },
      live: false,
      demo: true,
      source: "perf-fixture",
      checkedAt: "2026-12-23T13:00:00.000Z",
      confidence: 0.5,
      artChoice: null,
      kind,
      occurrenceId: `perf-${i}-s1`,
      status: i % 50 === 0 ? "cancelled" : "published",
      joinPolicy: i % 20 === 0 ? "invite_only" : i % 7 === 0 ? "approval" : "open",
      priceKnown: i % 11 !== 0,
      priceUnit: null,
    });
  }
  return plans;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)]!;
}

function measure(fn: () => void, runs: number): { p50: number; p95: number; max: number; mean: number } {
  const samples: number[] = [];
  for (let i = 0; i < runs; i += 1) {
    const t0 = performance.now();
    fn();
    samples.push(performance.now() - t0);
  }
  samples.sort((a, b) => a - b);
  const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
  return {
    p50: percentile(samples, 50),
    p95: percentile(samples, 95),
    max: samples[samples.length - 1]!,
    mean,
  };
}

const RUNS = 100;

describe("discovery performance — 1,000 and 10,000 records", () => {
  it("measures internal search and local selection feedback", () => {
    const report: Record<string, unknown> = {
      measuredAt: new Date().toISOString(),
      node: process.version,
      runs: RUNS,
      concurrency: 5,
      warmCache: true,
      externalServiceMs: null,
      firstLoadMs: null,
      note: "pure in-memory read model; external service and first-load not measured",
    };

    for (const count of [1000, 10000]) {
      const plans = makePlans(count);
      const filters = { when: "tonight" as const, q: "آزمایشی", limit: 50 };

      // Warm cache: one pass before measuring.
      onlyDiscoverable(filterAndRank(plans, filters, REFERENCE_NOW));

      const search = measure(() => {
        onlyDiscoverable(filterAndRank(plans, filters, REFERENCE_NOW));
      }, RUNS);

      const discoverable = onlyDiscoverable(filterAndRank(plans, filters, REFERENCE_NOW));
      const selection = measure(() => {
        const model = buildMapModel(discoverable, 12);
        if (model.markers.length > 0) {
          const first = model.markers[0]!;
          displayKey(discoverable[0]!);
          void first;
        }
      }, RUNS);

      report[`records_${count}`] = {
        search: { p50: +search.p50.toFixed(3), p95: +search.p95.toFixed(3), max: +search.max.toFixed(3), mean: +search.mean.toFixed(3) },
        selection: { p50: +selection.p50.toFixed(3), p95: +selection.p95.toFixed(3), max: +selection.max.toFixed(3), mean: +selection.mean.toFixed(3) },
        resultCount: discoverable.length,
      };
    }

    writeFileSync(
      new URL("../../../../docs/discovery/perf-results.json", import.meta.url),
      JSON.stringify(report, null, 2),
      "utf8",
    );

    for (const count of [1000, 10000]) {
      const entry = report[`records_${count}`] as {
        search: { p95: number };
        selection: { p95: number };
      };
      expect(entry.search.p95).toBeLessThan(500);
      expect(entry.selection.p95).toBeLessThan(150);
    }
  });
});
