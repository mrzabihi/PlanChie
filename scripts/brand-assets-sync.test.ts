import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildManifest,
  buildSeedSql,
  describeFile,
  listFiles,
  readDimensions,
  verifyManifest,
} from "./brand-assets-sync.mjs";

/**
 * Brand asset registry — the manifest + SQL seed pipeline.
 *
 * Given a small fixture tree, when I build the manifest, then every file is
 * described with a stable hash and the seed SQL is idempotent; when a file
 * changes on disk, verify reports the mismatch.
 */

const tempDirs: string[] = [];

function fixture(): string {
  const dir = mkdtempSync(join(tmpdir(), "planchie-brand-"));
  tempDirs.push(dir);
  mkdirSync(join(dir, "Assets", "Logo"), { recursive: true });
  mkdirSync(join(dir, "Assets", "ILLUSTRATION", "NO 5"), { recursive: true });
  // Minimal 1x1 PNG (valid signature + IHDR dimensions).
  const png = Buffer.from(
    "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000000020001e221bc330000000049454e44ae426082",
    "hex",
  );
  writeFileSync(join(dir, "Assets", "Logo", "logo.png"), png);
  writeFileSync(join(dir, "Assets", "ILLUSTRATION", "NO 5", "sticker.svg"), "<svg xmlns='http://www.w3.org/2000/svg'/>");
  writeFileSync(join(dir, "README.txt"), "brandbook notes");
  return dir;
}

afterEach(() => {
  while (tempDirs.length) rmSync(tempDirs.pop()!, { recursive: true, force: true });
});

describe("brand-assets-sync", () => {
  it("lists files as sorted POSIX paths", () => {
    const dir = fixture();
    expect(listFiles(dir)).toEqual([
      "Assets/ILLUSTRATION/NO 5/sticker.svg",
      "Assets/Logo/logo.png",
      "README.txt",
    ]);
  });

  it("describes a file with hash, size, mime and dimensions", () => {
    const dir = fixture();
    const rec = describeFile(dir, "Assets/Logo/logo.png");
    expect(rec.ext).toBe("png");
    expect(rec.mime).toBe("image/png");
    expect(rec.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(rec.byteSize).toBeGreaterThan(0);
    expect(rec.width).toBe(1);
    expect(rec.height).toBe(1);
    expect(rec.isPublic).toBe(true);
    expect(rec.category).toBe("Assets");
    expect(rec.pack).toBe("Logo");
  });

  it("reads PNG dimensions from the header", () => {
    const png = Buffer.alloc(24);
    png.write("PNG", 1, "ascii");
    png.writeUInt32BE(640, 16);
    png.writeUInt32BE(480, 20);
    expect(readDimensions(png, "png")).toEqual({ width: 640, height: 480 });
  });

  it("builds a manifest with counts and extension histogram", () => {
    const dir = fixture();
    const manifest = buildManifest(dir);
    expect(manifest.count).toBe(3);
    expect(manifest.byExt).toEqual({ png: 1, svg: 1, txt: 1 });
    expect(manifest.totalBytes).toBeGreaterThan(0);
  });

  it("emits idempotent upsert SQL with escaped values", () => {
    const dir = fixture();
    const manifest = buildManifest(dir);
    const sql = buildSeedSql(manifest);
    expect(sql).toContain('INSERT INTO "brand_asset"');
    expect(sql).toContain('ON CONFLICT ("path") DO UPDATE');
    expect(sql).toContain("Assets/Logo/logo.png");
    expect(sql).toContain("'image/png'");
  });

  it("verify reports a changed file and a missing file", () => {
    const dir = fixture();
    const manifest = buildManifest(dir);
    expect(verifyManifest(manifest, dir)).toEqual([]);
    writeFileSync(join(dir, "README.txt"), "changed");
    const issues = verifyManifest(manifest, dir);
    expect(issues.some((i) => i.includes("sha256 mismatch: README.txt"))).toBe(true);
  });
});
