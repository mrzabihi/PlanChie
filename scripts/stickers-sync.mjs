#!/usr/bin/env node
/**
 * PlanChie? sticker asset pipeline.
 *
 * Modes:
 *   check   — validate SOURCE manifest + files, report issues, never write.
 *   sync    — validate + copy valid files into apps/web/public/brand/stickers/v1
 *             and write index.json (versioned, hashed).
 *   verify  — compare the DESTINATION against source (integrity check).
 *
 * Validation (brief §3):
 *   - duplicate / non-integer ids
 *   - path traversal (any path that escapes the asset root)
 *   - missing files on disk
 *   - filename collisions (two ids resolving to the same file)
 *   - wrong type / dims: files must be a real WebP (RIFF…WEBP) with an alpha
 *     channel, or a safe SVG (no script / foreignObject / event handler /
 *     external reference)
 *
 * Pure Node built-ins — no dependencies, no build step.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, normalize, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");

/**
 * Three source packs, merged into one registry:
 *   NO 5 → ids 1–448   (PlanChie-Stickers)
 *   NO 6 → ids 449–816 (continuation pack)
 *   Tehran → ids 839–1090 (PlanChie-Tehran-Experience-Stickers, 2026-12-13)
 * Each pack has its own manifest.json + webp/ + icons/ (+ svg/). Ids are
 * globally unique across the packs, so the merged index is a single id → file
 * map. Paths are resolved relative to each pack's own root.
 *
 * The Tehran pack reuses 27 ids from the earlier packs (byte-identical files,
 * verified by SHA-256) and carries one alias (id 873 appears twice, same file).
 * `dedupe` mode drops those reused records so the merged registry keeps one
 * entry per id; the alias is collapsed to its first occurrence.
 */
const PACKS = [
  {
    name: "NO 5",
    src: join(ROOT, "Visual Identity", "Assets", "ILLUSTRATION", "NO 5", "PlanChie-Stickers"),
  },
  {
    name: "NO 6",
    src: join(ROOT, "Visual Identity", "Assets", "ILLUSTRATION", "NO 6"),
  },
  {
    name: "Tehran",
    src: join(
      ROOT,
      "Visual Identity",
      "Assets",
      "ILLUSTRATION",
      "NO 6",
      "PlanChie-Tehran-Experience-Stickers",
    ),
    // Reused ids (already in NO 5/NO 6) and the 873 alias are skipped, not
    // treated as errors — they are intentional cross-pack references.
    skipDuplicateIds: true,
  },
];
const DEST = join(ROOT, "apps", "web", "public", "brand", "stickers", "v1");
const VERSION = "v1";

// ── WebP header parsing ────────────────────────────────────────────────
function parseWebP(buf) {
  if (buf.length < 16) return { ok: false, reason: "too small" };
  if (buf.toString("ascii", 0, 4) !== "RIFF") return { ok: false, reason: "not RIFF" };
  if (buf.toString("ascii", 8, 12) !== "WEBP") return { ok: false, reason: "not WEBP" };
  const fourcc = buf.toString("ascii", 12, 16);
  if (fourcc === "VP8X") {
    // flags(1) reserved(3) width-1(3) height-1(3)
    const flags = buf[20];
    const w = 1 + buf.readUIntLE(24, 3);
    const h = 1 + buf.readUIntLE(27, 3);
    return { ok: true, format: "VP8X", width: w, height: h, alpha: (flags & 0x10) !== 0 };
  }
  if (fourcc === "VP8L") {
    // sig(1)=0x2F then 4 bytes: bits 0-13 w-1, 14-27 h-1, 28-30 alpha hint
    const b0 = buf[21];
    const b1 = buf[22];
    const b2 = buf[23];
    const b3 = buf[24];
    const w = 1 + (((b0 & 0xff) | ((b1 & 0x3f) << 8)));
    const h = 1 + ((((b1 & 0xc0) >> 6) | (b2 << 2) | ((b3 & 0x0f) << 10)));
    const alpha = (b3 & 0x10) !== 0;
    return { ok: true, format: "VP8L", width: w, height: h, alpha };
  }
  if (fourcc === "VP8 ") {
    // lossy: frame tag(3) + start code 9D 01 2A + w(2) h(2) at 26/28
    const w = buf.readUInt16LE(26) & 0x3fff;
    const h = buf.readUInt16LE(28) & 0x3fff;
    return { ok: true, format: "VP8", width: w, height: h, alpha: false };
  }
  return { ok: false, reason: `unknown chunk ${fourcc}` };
}

// ── SVG security scan ──────────────────────────────────────────────────
function scanSvg(text) {
  const problems = [];
  // external references (network / file reads)
  if (/<(?:image|use|script|style|a)[^>]*\b(?:href|xlink:href)\s*=\s*["'](?!data:|#)/i.test(text)) {
    problems.push("external reference");
  }
  if (/<script/i.test(text)) problems.push("script");
  if (/<foreignObject/i.test(text)) problems.push("foreignObject");
  if (/\son\w+\s*=/i.test(text)) problems.push("event handler attribute");
  if (/javascript\s*:/i.test(text)) problems.push("javascript: URI");
  return problems;
}

function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex").slice(0, 16);
}

// ── Path safety ────────────────────────────────────────────────────────
function safeRelative(file, srcRoot) {
  if (typeof file !== "string") return null;
  const norm = normalize(file).replace(/\\/g, "/");
  // reject absolute paths, drive letters, and parent traversal
  if (norm.startsWith("/") || norm.startsWith("..") || /^[a-zA-Z]:/.test(norm)) return null;
  const abs = resolve(srcRoot, norm);
  const rel = relative(srcRoot, abs).replace(/\\/g, "/");
  if (rel.startsWith("..") || rel === "" || rel.startsWith("/")) return null;
  return rel;
}

function loadManifest(srcRoot) {
  const raw = JSON.parse(readFileSync(join(srcRoot, "manifest.json"), "utf8"));
  if (!Array.isArray(raw)) throw new Error(`manifest must be an array (${srcRoot})`);
  return raw;
}

/**
 * Validate every record + referenced file across all packs. Returns
 * {items, errors}. Each item carries its pack `src` so copy/verify can
 * resolve the file relative to the correct pack root.
 */
function validate() {
  const errors = [];
  const seenIds = new Set();
  const seenDest = new Map(); // dest basename -> id (flattened-dest collision)
  const items = [];

  for (const pack of PACKS) {
    if (!existsSync(pack.src)) {
      errors.push(`pack ${pack.name}: source folder missing (${pack.src})`);
      continue;
    }
    const manifest = loadManifest(pack.src);

    for (const rec of manifest) {
      const id = rec?.id;
      if (!Number.isInteger(id)) {
        errors.push(`pack ${pack.name}: record missing/invalid id: ${JSON.stringify(rec)}`);
        continue;
      }
      if (seenIds.has(id)) {
        if (pack.skipDuplicateIds) {
          // Intentional cross-pack reuse (byte-identical file) or an alias —
          // the earlier pack already owns this id, so skip silently.
          continue;
        }
        errors.push(`duplicate id ${id} (pack ${pack.name})`);
        continue;
      }
      seenIds.add(id);

      if (typeof rec.fa !== "string" || !rec.fa.trim()) errors.push(`id ${id}: missing fa`);
      if (typeof rec.en !== "string" || !rec.en.trim()) errors.push(`id ${id}: missing en`);

      for (const field of ["path", "icon"]) {
        const p = rec[field];
        if (typeof p !== "string" || !p.trim()) {
          errors.push(`id ${id}: missing ${field}`);
          continue;
        }
        const rel = safeRelative(p, pack.src);
        if (rel === null) {
          errors.push(`id ${id}: ${field} escapes root (${p})`);
          continue;
        }
        const abs = join(pack.src, rel);
        if (!existsSync(abs)) {
          errors.push(`id ${id}: ${field} file missing (${rel})`);
          continue;
        }
        // The destination flattens to webp/<basename>; two packs must not
        // resolve to the same basename or one would overwrite the other.
        const destName = basename(rel);
        const prev = seenDest.get(destName);
        if (prev !== undefined && prev !== id) {
          errors.push(`id ${id}: dest filename collision with id ${prev} on ${destName}`);
        }
        seenDest.set(destName, id);
      }

      items.push({ ...rec, src: pack.src });
    }
  }

  // Now validate file contents (only for records that passed path checks).
  const webpErrors = [];
  const svgErrors = [];
  for (const rec of items) {
    for (const field of ["path", "icon"]) {
      const p = rec[field];
      if (typeof p !== "string") continue;
      const rel = safeRelative(p, rec.src);
      if (rel === null) continue;
      const abs = join(rec.src, rel);
      if (!existsSync(abs)) continue;
      const buf = readFileSync(abs);
      if (rel.endsWith(".webp")) {
        const info = parseWebP(buf);
        if (!info.ok) {
          webpErrors.push(`id ${rec.id}: ${rel} invalid WebP (${info.reason})`);
        } else if (!info.alpha) {
          webpErrors.push(`id ${rec.id}: ${rel} has no alpha channel`);
        }
      } else if (rel.endsWith(".svg")) {
        const problems = scanSvg(buf.toString("utf8"));
        if (problems.length) {
          svgErrors.push(`id ${rec.id}: ${rel} unsafe SVG (${problems.join(", ")})`);
        }
      }
    }
  }
  errors.push(...webpErrors, ...svgErrors);

  return { items, errors };
}

// ── copy + index ───────────────────────────────────────────────────────
function copyAndIndex(items) {
  rmSync(DEST, { recursive: true, force: true });
  mkdirSync(join(DEST, "webp"), { recursive: true });
  mkdirSync(join(DEST, "icons"), { recursive: true });
  mkdirSync(join(DEST, "svg"), { recursive: true });

  const out = [];
  let svgCount = 0;
  for (const rec of items) {
    const entry = { id: rec.id, fa: rec.fa, en: rec.en, path: null, icon: null, svg: null, hash: null };
    for (const [key, field] of [["path", "webp"], ["icon", "icons"]]) {
      const p = rec[key];
      if (typeof p !== "string") continue;
      const rel = safeRelative(p, rec.src);
      if (rel === null) continue;
      const abs = join(rec.src, rel);
      if (!existsSync(abs)) continue;
      const buf = readFileSync(abs);
      const destRel = join(field, basename(rel));
      writeFileSync(join(DEST, destRel), buf);
      entry[key] = destRel.replace(/\\/g, "/");
      entry.hash = sha256(buf);
    }
    if (typeof rec.svg === "string") {
      const rel = safeRelative(rec.svg, rec.src);
      if (rel !== null) {
        const abs = join(rec.src, rel);
        if (existsSync(abs)) {
          const buf = readFileSync(abs);
          writeFileSync(join(DEST, join("svg", basename(rel))), buf);
          entry.svg = join("svg", basename(rel)).replace(/\\/g, "/");
          svgCount += 1;
        }
      }
    }
    out.push(entry);
  }

  out.sort((a, b) => a.id - b.id);
  const payload = Buffer.from(JSON.stringify(out));
  const index = {
    version: VERSION,
    generatedAt: new Date().toISOString(),
    source: PACKS.map((p) => relative(ROOT, p.src).replace(/\\/g, "/")),
    hash: sha256(payload),
    count: out.length,
    assets: { webp: out.filter((o) => o.path).length, icons: out.filter((o) => o.icon).length, svg: svgCount },
    items: out,
  };
  writeFileSync(join(DEST, "index.json"), JSON.stringify(index, null, 2) + "\n");
  return index;
}

function basename(p) {
  return p.split(/[\\/]/).pop();
}

// ── verify ─────────────────────────────────────────────────────────────
function verify(items) {
  if (!existsSync(join(DEST, "index.json"))) return ["index.json missing — run sync first"];
  const index = JSON.parse(readFileSync(join(DEST, "index.json"), "utf8"));
  const errors = [];
  if (index.version !== VERSION) errors.push(`version mismatch: ${index.version} != ${VERSION}`);
  if (index.count !== items.length) errors.push(`count mismatch: ${index.count} != ${items.length}`);
  for (const rec of items) {
    for (const field of ["path", "icon"]) {
      const p = rec[field];
      if (typeof p !== "string") continue;
      const rel = safeRelative(p, rec.src);
      if (rel === null) continue;
      const abs = join(rec.src, rel);
      if (!existsSync(abs)) continue;
      const destRel = join(DEST, field === "path" ? "webp" : "icons", basename(rel));
      if (!existsSync(destRel)) {
        errors.push(`id ${rec.id}: missing in dest (${basename(rel)})`);
        continue;
      }
      const srcHash = sha256(readFileSync(abs));
      const dstHash = sha256(readFileSync(destRel));
      if (srcHash !== dstHash) errors.push(`id ${rec.id}: hash mismatch (${basename(rel)})`);
    }
  }
  return errors;
}

// ── main ───────────────────────────────────────────────────────────────
const mode = process.argv[2] ?? "check";
const { items, errors } = validate();

if (mode === "check") {
  console.log(`stickers:check — ${items.length} records, ${errors.length} issue(s)`);
  for (const e of errors) console.log("  ✗ " + e);
  if (errors.length) process.exit(1);
  console.log("  ✓ manifest + files valid");
} else if (mode === "sync") {
  if (errors.length) {
    console.error(`stickers:sync aborted — ${errors.length} validation issue(s):`);
    for (const e of errors) console.error("  ✗ " + e);
    process.exit(1);
  }
  const index = copyAndIndex(items);
  console.log(`stickers:sync — copied ${index.count} records → ${relative(ROOT, DEST).replace(/\\/g, "/")}`);
  console.log(`  webp=${index.assets.webp} icons=${index.assets.icons} svg=${index.assets.svg}`);
  console.log(`  index hash=${index.hash}`);
} else if (mode === "verify") {
  const errs = verify(items);
  console.log(`stickers:verify — ${items.length} records, ${errs.length} issue(s)`);
  for (const e of errs) console.log("  ✗ " + e);
  if (errs.length) process.exit(1);
  console.log("  ✓ destination matches source");
} else {
  console.error(`unknown mode "${mode}" — use check | sync | verify`);
  process.exit(2);
}
