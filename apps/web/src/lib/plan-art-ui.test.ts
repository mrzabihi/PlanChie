/**
 * RG02 — «هویت پلن‌چیه؟ در جریان کامل یکسان بماند» (UI half).
 *
 * Static-source contract for the web surfaces:
 *  - a plan's server-resolved sticker (`artSrc`) wins over world art on every
 *    discovery card;
 *  - the passport index, memory studio and friends/groups list render the
 *    per-item sticker;
 *  - no `"use client"` module imports the sticker registry (the 267 KB
 *    `index.json`), so the full 1090-sticker bundle never ships to the browser.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const WEB = resolve(__dirname, "../..");
const read = (rel: string) => readFileSync(resolve(WEB, rel), "utf8");

describe("RG02 — sticker-first art on discovery cards", () => {
  it("rail-card artFor prefers plan.artSrc before world art", () => {
    const src = read("src/components/discover/rail-card.tsx");
    const fn = src.slice(src.indexOf("export function artFor"), src.indexOf("export function faTime"));
    expect(fn).toContain("if (plan.artSrc) return plan.artSrc;");
    expect(fn.indexOf("plan.artSrc")).toBeLessThan(fn.indexOf("worldById"));
  });

  it("home-card artFor prefers plan.artSrc before world art", () => {
    const src = read("src/app/(product)/home/home-card.tsx");
    const fn = src.slice(src.indexOf("export function artFor"), src.indexOf("export function priceLabel"));
    expect(fn).toContain("if (plan.artSrc) return plan.artSrc;");
    expect(fn.indexOf("plan.artSrc")).toBeLessThan(fn.indexOf("worldById"));
  });

  it("discover page, home data, nearby and map resolve art on the server", () => {
    expect(read("src/app/(product)/discover/page.tsx")).toContain("withPlanArtList");
    expect(read("src/app/(product)/home/home-data.ts")).toContain("withPlanArtList");
    expect(read("src/app/(product)/home/home-nearby.tsx")).toContain("withPlanArtList");
    expect(read("src/app/(product)/map/page.tsx")).toContain("withPlanArtList");
    expect(read("src/app/api/discovery/route.ts")).toContain("withPlanArtList");
  });
});

describe("RG02 — per-item sticker on passport, memory and groups", () => {
  it("passport experience index renders item.artSrc", () => {
    const src = read("src/components/passport/experience-index.tsx");
    expect(src).toContain("item.artSrc");
    expect(src).toContain('className="sticker-thumb"');
  });

  it("passport page resolves artSrc for experiences and shareable stamps", () => {
    const src = read("src/app/(product)/passport/page.tsx");
    expect(src).toContain("artChoiceSrc(item.artChoice)");
    expect(src).toContain("artChoiceSrc(detail?.artChoice ?? null)");
  });

  it("memory studio renders m.artSrc and the API resolves it", () => {
    expect(read("src/app/(product)/magazine/memory/memory-studio.tsx")).toContain("m.artSrc");
    expect(read("src/app/api/magazine/memories/mine/route.ts")).toContain("artChoiceSrc(m.artChoice)");
  });

  it("friends page resolves each owned group's emblem and the client renders it", () => {
    expect(read("src/app/(product)/friends/page.tsx")).toContain("artChoiceSrc(g.artChoice)");
    const client = read("src/app/(product)/friends/relations-client.tsx");
    expect(client).toContain("groupArt[g.id]");
    expect(client).toContain('className="rel-row__avatar sticker-thumb"');
  });
});

describe("RG02 — the sticker index never enters a client bundle", () => {
  it("no card or client module imports the server sticker registry", () => {
    const files = [
      "src/components/discover/rail-card.tsx",
      "src/app/(product)/home/home-card.tsx",
      "src/components/passport/experience-index.tsx",
      "src/app/(product)/magazine/memory/memory-studio.tsx",
      "src/app/(product)/friends/relations-client.tsx",
    ];
    for (const rel of files) {
      const src = read(rel);
      expect(src, rel).not.toContain("sticker-assets");
      expect(src, rel).not.toContain("stickerPath");
    }
  });

  it("the client surfaces stay client components (they receive artSrc as a prop)", () => {
    for (const rel of [
      "src/components/passport/experience-index.tsx",
      "src/app/(product)/magazine/memory/memory-studio.tsx",
      "src/app/(product)/friends/relations-client.tsx",
    ]) {
      expect(read(rel).startsWith('"use client"'), rel).toBe(true);
    }
  });

  it("plan-art.ts is the only bridge and resolves through stickerPath", () => {
    const src = read("src/lib/plan-art.ts");
    expect(src).toContain('from "./sticker-assets"');
    expect(src).toContain("stickerPath(");
    expect(src).toContain("export function artChoiceSrc");
  });
});
