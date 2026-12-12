import { describe, expect, it, beforeEach } from "vitest";
import { buildAdminReport } from "./reporting.usecase";
import { devResetMagazineStore } from "./dev-store";
import { seedMagazineDemo } from "./seed-demo";
import { seedVideoDemo } from "./video.usecase";
import { seedMemoryDemo } from "./memory.usecase";
import { seedLeagueDemo } from "./league.usecase";

describe("magazine report builder", () => {
  beforeEach(() => {
    process.env.NODE_ENV = "test";
    process.env.AUTH_DEV_MODE = "1";
    devResetMagazineStore();
  });

  it("an empty store reports every group as no_data, never a fake zero", async () => {
    const report = await buildAdminReport();
    expect(report.attention).toHaveLength(0);
    expect(report.conversion).toHaveLength(0);
    expect(report.groups).toHaveLength(5);
    for (const group of report.groups) {
      for (const metric of group.metrics) {
        expect(metric.state).toBe("no_data");
      }
    }
  });

  it("seeded demo data produces real data states and a real-zero metric", async () => {
    seedMagazineDemo();
    seedVideoDemo();
    seedMemoryDemo();
    seedLeagueDemo();

    const report = await buildAdminReport();
    const groups = Object.fromEntries(report.groups.map((g) => [g.key, g]));

    // Five honest domains, in order.
    expect(report.groups.map((g) => g.key)).toEqual([
      "editorial",
      "readers",
      "video",
      "memory",
      "league",
    ]);

    // Editorial: 4 articles, 3 published, 1 in review, 0 drafts/stopped.
    const editorial = groups.editorial!;
    const total = editorial.metrics.find((m) => m.key === "articles_total")!;
    expect(total.value).toBe(4);
    expect(total.state).toBe("data");
    const drafts = editorial.metrics.find((m) => m.key === "articles_draft")!;
    expect(drafts.value).toBe(0);
    // Real zero: the source HAS articles, but none are drafts — not "no_data".
    expect(drafts.state).toBe("zero");

    // Attention queue is non-empty and honest (submitted article + failed video).
    expect(report.attention.some((a) => a.kind === "article_review")).toBe(true);
    expect(report.attention.some((a) => a.kind === "video_failed")).toBe(true);

    // Conversion rows exist for every published article (3) — no fabricated readers.
    expect(report.conversion).toHaveLength(3);
    for (const row of report.conversion) {
      expect(row.uniqueReaders).toBe(0);
      expect(row.conversionRatePct).toBeNull();
      expect(row.note).toBe("هنوز خواننده‌ی قابل انتساب ثبت نشده است");
    }

    // League group has the seeded season.
    const league = groups.league!;
    expect(league.metrics.find((m) => m.key === "leagues_total")!.value).toBe(1);
    expect(league.metrics.find((m) => m.key === "leagues_total")!.state).toBe("data");

    // Memory is aggregated-only: statuses, no private text anywhere in the report.
    const statuses = report.memoryStatus.map((r) => r.status);
    expect(statuses).toContain("published");
    expect(statuses).toContain("private");
    expect(JSON.stringify(report)).not.toContain("متن خصوصی این خاطره");
  });

  it("returns an empty honest report in production (no dev read-model)", async () => {
    seedMagazineDemo();
    process.env.NODE_ENV = "production";
    const report = await buildAdminReport();
    expect(report.groups).toHaveLength(0);
    expect(report.conversion).toHaveLength(0);
    expect(report.attention).toHaveLength(0);
  });
});
