#!/usr/bin/env node
/**
 * PlanChie? brand asset registry pipeline.
 *
 * Indexes every file under `Visual Identity/` (the real brandbook, illustration
 * packs, fonts, logos, avatars, stickers) into a deterministic manifest and a
 * SQL seed for the `brand_asset` table (migration 0050).
 *
 * Modes:
 *   check   — walk the tree, validate, print counts. Never writes.
 *   sync    — write `docs/brand-assets-manifest.json` (sorted, hashed).
 *   verify  — compare the manifest against the files on disk.
 *   seed    — write `packages/db/seed/brand_asset.sql` (idempotent upsert).
 *
 * Pure Node built-ins — no dependencies, no build step.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const SOURCE = join(ROOT, "Visual Identity");
const MANIFEST = join(ROOT, "docs", "brand-assets-manifest.json");
const SEED = join(ROOT, "packages", "db", "seed", "brand_asset.sql");

const MIME = {
  webp: "image/webp",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  svg: "image/svg+xml",
  ico: "image/x-icon",
  pdf: "application/pdf",
  zip: "application/zip",
  json: "application/json",
  md: "text/markdown",
  txt: "text/plain",
  html: "text/html",
  css: "text/css",
  js: "text/javascript",
  woff: "font/woff",
  woff2: "font/woff2",
  ttf: "font/ttf",
  otf: "font/otf",
  mp4: "video/mp4",
  webm: "video/webm",
  psd: "image/vnd.adobe.photoshop",
  ai: "application/postscript",
  eps: "application/postscript",
};

/** Extensions whose bytes are safe to serve from the public web app. */
const PUBLIC_EXTS = new Set(["webp", "png", "jpg", "jpeg", "gif", "svg", "ico", "woff", "woff2", "ttf", "otf"]);

function toPosix(p) {
  return p.split(sep).join("/");
}

function extOf(name) {
  const i = name.lastIndexOf(".");
  return i > 0 ? name.slice(i + 1).toLowerCase() : "";
}

function mimeOf(ext) {
  return MIME[ext] ?? "application/octet-stream";
}

/** Read raster dimensions from the file header. Returns null when unknown. */
export function readDimensions(buf, ext) {
  try {
    if (ext === "png") {
      if (buf.length < 24) return null;
      if (buf.toString("ascii", 1, 4) !== "PNG") return null;
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }
    if (ext === "gif") {
      if (buf.length < 10) return null;
      if (buf.toString("ascii", 0, 3) !== "GIF") return null;
      return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
    }
    if (ext === "webp") {
      if (buf.length < 30) return null;
      if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WEBP") return null;
      const fourcc = buf.toString("ascii", 12, 16);
      if (fourcc === "VP8X") {
        return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
      }
      if (fourcc === "VP8 ") {
        // Lossy: frame header starts at 20; width/height are 14-bit LE at 26/28.
        return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
      }
      if (fourcc === "VP8L") {
        const bits = buf.readUInt32LE(21);
        return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
      }
      return null;
    }
    if (ext === "jpg" || ext === "jpeg") {
      if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
      let i = 2;
      while (i + 9 < buf.length) {
        if (buf[i] !== 0xff) {
          i += 1;
          continue;
        }
        const marker = buf[i + 1];
        if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
          i += 2;
          continue;
        }
        const len = buf.readUInt16BE(i + 2);
        if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
          return { width: buf.readUInt16BE(i + 7), height: buf.readUInt16BE(i + 5) };
        }
        i += 2 + len;
      }
      return null;
    }
  } catch {
    return null;
  }
  return null;
}

/** Walk `Visual Identity/` and return sorted POSIX-relative file paths. */
export function listFiles(root = SOURCE) {
  const out = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) out.push(toPosix(relative(root, full)));
    }
  };
  walk(root);
  return out.sort();
}

/** Build one manifest record for a file. */
export function describeFile(root, relPath) {
  const full = join(root, relPath);
  const buf = readFileSync(full);
  const ext = extOf(relPath);
  const parts = relPath.split("/");
  const dims = readDimensions(buf, ext);
  return {
    path: relPath,
    category: parts.length > 1 ? parts[0] : "root",
    pack: parts.length > 2 ? parts[1] : null,
    filename: parts[parts.length - 1],
    ext,
    mime: mimeOf(ext),
    byteSize: buf.length,
    sha256: createHash("sha256").update(buf).digest("hex"),
    width: dims?.width ?? null,
    height: dims?.height ?? null,
    isPublic: PUBLIC_EXTS.has(ext),
  };
}

/** Build the full manifest for the source tree. */
export function buildManifest(root = SOURCE) {
  const files = listFiles(root);
  const assets = files.map((f) => describeFile(root, f));
  const totalBytes = assets.reduce((n, a) => n + a.byteSize, 0);
  const byExt = {};
  for (const a of assets) byExt[a.ext] = (byExt[a.ext] ?? 0) + 1;
  return {
    version: 1,
    source: "Visual Identity",
    generatedAt: new Date().toISOString(),
    count: assets.length,
    totalBytes,
    byExt,
    assets,
  };
}

function sqlString(value) {
  if (value === null || value === undefined) return "NULL";
  return `'${String(value).replace(/'/g, "''")}'`;
}

/** Emit an idempotent upsert SQL file for the `brand_asset` table. */
export function buildSeedSql(manifest) {
  const lines = [
    "-- Brand asset seed — generated by scripts/brand-assets-sync.mjs seed.",
    "-- Idempotent: upserts by `path`; never deletes rows for files that still exist.",
    "-- Apply after migration 0050_brand_asset.sql.",
    "",
  ];
  for (const a of manifest.assets) {
    lines.push(
      `INSERT INTO "brand_asset" ("path","category","pack","filename","ext","mime","byte_size","sha256","width","height","is_public") VALUES (` +
        [
          sqlString(a.path),
          sqlString(a.category),
          sqlString(a.pack),
          sqlString(a.filename),
          sqlString(a.ext),
          sqlString(a.mime),
          String(a.byteSize),
          sqlString(a.sha256),
          a.width === null ? "NULL" : String(a.width),
          a.height === null ? "NULL" : String(a.height),
          a.isPublic ? "true" : "false",
        ].join(",") +
        `) ON CONFLICT ("path") DO UPDATE SET "category"=EXCLUDED."category","pack"=EXCLUDED."pack","filename"=EXCLUDED."filename","ext"=EXCLUDED."ext","mime"=EXCLUDED."mime","byte_size"=EXCLUDED."byte_size","sha256"=EXCLUDED."sha256","width"=EXCLUDED."width","height"=EXCLUDED."height","is_public"=EXCLUDED."is_public","updated_at"=now();`,
    );
  }
  return lines.join("\n") + "\n";
}

/** Compare a manifest against the files on disk. */
export function verifyManifest(manifest, root = SOURCE) {
  const issues = [];
  const onDisk = new Set(listFiles(root));
  const inManifest = new Set(manifest.assets.map((a) => a.path));
  for (const a of manifest.assets) {
    if (!onDisk.has(a.path)) {
      issues.push(`missing on disk: ${a.path}`);
      continue;
    }
    const actual = describeFile(root, a.path);
    if (actual.sha256 !== a.sha256) issues.push(`sha256 mismatch: ${a.path}`);
    if (actual.byteSize !== a.byteSize) issues.push(`size mismatch: ${a.path}`);
  }
  for (const p of onDisk) {
    if (!inManifest.has(p)) issues.push(`not in manifest: ${p}`);
  }
  return issues;
}

function main() {
  const mode = process.argv[2] ?? "check";
  if (!existsSync(SOURCE)) {
    console.error(`Source directory not found: ${SOURCE}`);
    process.exit(1);
  }
  if (mode === "check") {
    const manifest = buildManifest();
    console.log(`Brand assets: ${manifest.count} files, ${(manifest.totalBytes / 1048576).toFixed(1)} MB`);
    console.log(`By extension: ${JSON.stringify(manifest.byExt)}`);
    return;
  }
  if (mode === "sync") {
    const manifest = buildManifest();
    mkdirSync(dirname(MANIFEST), { recursive: true });
    writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n");
    console.log(`Wrote ${relative(ROOT, MANIFEST)} (${manifest.count} assets)`);
    return;
  }
  if (mode === "verify") {
    if (!existsSync(MANIFEST)) {
      console.error("Manifest missing — run `node scripts/brand-assets-sync.mjs sync` first.");
      process.exit(1);
    }
    const manifest = JSON.parse(readFileSync(MANIFEST, "utf8"));
    const issues = verifyManifest(manifest);
    if (issues.length) {
      console.error(`Brand asset manifest has ${issues.length} issue(s):`);
      for (const i of issues.slice(0, 20)) console.error(`  - ${i}`);
      process.exit(1);
    }
    console.log(`Brand asset manifest OK (${manifest.count} assets)`);
    return;
  }
  if (mode === "seed") {
    const manifest = existsSync(MANIFEST)
      ? JSON.parse(readFileSync(MANIFEST, "utf8"))
      : buildManifest();
    mkdirSync(dirname(SEED), { recursive: true });
    writeFileSync(SEED, buildSeedSql(manifest));
    console.log(`Wrote ${relative(ROOT, SEED)} (${manifest.count} rows)`);
    return;
  }
  console.error(`Unknown mode: ${mode}. Use check | sync | verify | seed.`);
  process.exit(1);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
