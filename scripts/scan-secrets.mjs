#!/usr/bin/env node
/**
 * Secret scanner (SE02).
 *
 * Scans three surfaces for leaked credentials:
 *   - a Git range (added lines only, via `git diff --unified=0`),
 *   - build output (`.next-build`, `.next`),
 *   - public files (`apps/web/public`, `apps/admin/public`),
 *   - and, by default, every tracked file.
 *
 * The scanner NEVER prints the matched value — only `file:line  rule-id` —
 * so a finding can be triaged without re-leaking the secret into CI logs.
 *
 * Exit code 1 on any finding (so a build/CI step stops), 0 when clean.
 *
 * Usage:
 *   node scripts/scan-secrets.mjs                       # tracked + public + build
 *   node scripts/scan-secrets.mjs --range HEAD~1..HEAD  # added lines in a Git range
 *   node scripts/scan-secrets.mjs --build               # build output only
 *   node scripts/scan-secrets.mjs --public              # public files only
 *   node scripts/scan-secrets.mjs --path <dir>          # an arbitrary directory
 *   node scripts/scan-secrets.mjs --json                # machine-readable output
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();

/** High-confidence provider/credential shapes — flagged everywhere. */
export const STRONG_PATTERNS = [
  { id: "private-key", re: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/ },
  { id: "openai-key", re: /\bsk-[A-Za-z0-9_-]{20,}\b/ },
  { id: "aws-access-key", re: /\bAKIA[0-9A-Z]{16}\b/ },
  { id: "github-pat", re: /\bghp_[A-Za-z0-9]{30,}\b/ },
  { id: "github-fine-pat", re: /\bgithub_pat_[A-Za-z0-9_]{20,}\b/ },
  { id: "slack-token", re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/ },
  { id: "google-api-key", re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { id: "stripe-live", re: /\bsk_live_[0-9a-zA-Z]{16,}\b/ },
];

/** Generic "secret-named field assigned a long literal" — skipped in tests/e2e. */
export const GENERIC_PATTERN = {
  id: "secret-assignment",
  re: /(?:secret|password|api[_-]?key|token)\s*[:=]\s*["'][A-Za-z0-9_\-+/=]{24,}["']/i,
};

const TEXT_EXTS = new Set([
  ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json", ".html", ".htm",
  ".css", ".map", ".txt", ".xml", ".svg", ".yml", ".yaml", ".md", ".sh", ".ps1",
]);

const BUILD_DIRS = [
  ".next-build",
  "apps/web/.next-build",
  "apps/admin/.next-build",
  "apps/web/.next",
  "apps/admin/.next",
];

const PUBLIC_DIRS = ["apps/web/public", "apps/admin/public"];

/** Test files and e2e scripts legitimately hold fake credentials. */
export function isTestLike(rel) {
  return (
    /\.(?:test|spec)\.tsx?$/.test(rel) ||
    /(^|\/)scripts\/e2e-/.test(rel) ||
    /(^|\/)__fixtures__\//.test(rel)
  );
}

/** Scan one line of text; returns findings without the matched value. */
export function scanLine(text, file, line, opts = {}) {
  const findings = [];
  for (const p of STRONG_PATTERNS) {
    if (p.re.test(text)) findings.push({ file, line, rule: p.id });
  }
  if (!opts.skipGeneric && GENERIC_PATTERN.re.test(text)) {
    findings.push({ file, line, rule: GENERIC_PATTERN.id });
  }
  return findings;
}

/** Parse a unified diff and return only added lines with their new line number. */
export function parseUnifiedDiff(diff) {
  const out = [];
  let file = null;
  let newLine = 0;
  for (const raw of diff.split(/\r?\n/)) {
    if (raw.startsWith("+++ ")) {
      const p = raw.slice(4).trim();
      file = p === "/dev/null" ? null : p.replace(/^b\//, "");
      continue;
    }
    if (raw.startsWith("--- ")) continue;
    if (raw.startsWith("@@")) {
      const m = raw.match(/\+(\d+)(?:,(\d+))?/);
      if (m) newLine = Number(m[1]);
      continue;
    }
    if (raw.startsWith("+") && !raw.startsWith("+++")) {
      if (file) out.push({ file, line: newLine, text: raw.slice(1) });
      newLine += 1;
      continue;
    }
    if (raw.startsWith("-") && !raw.startsWith("---")) continue;
    if (raw.startsWith(" ")) newLine += 1;
  }
  return out;
}

function walk(dir, out = []) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    if (e.name === "node_modules" || e.name === ".git") continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.isFile()) out.push(p);
  }
  return out;
}

function scanFile(file, displayPath) {
  const ext = extname(file).toLowerCase();
  if (!TEXT_EXTS.has(ext)) return [];
  let st;
  try {
    st = statSync(file);
  } catch {
    return [];
  }
  if (st.size > 2 * 1024 * 1024) return [];
  let text;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    return [];
  }
  if (text.includes("\u0000")) return [];
  const skipGeneric = isTestLike(displayPath);
  const findings = [];
  text.split(/\r?\n/).forEach((line, i) => {
    for (const f of scanLine(line, displayPath, i + 1, { skipGeneric })) findings.push(f);
  });
  return findings;
}

/** Scan a directory tree (relative to cwd or absolute). */
export function scanDirectory(dir) {
  const abs = resolve(ROOT, dir);
  const findings = [];
  for (const file of walk(abs)) {
    const rel = relative(ROOT, file).replace(/\\/g, "/");
    findings.push(...scanFile(file, rel));
  }
  return findings;
}

/** Scan every tracked file via `git ls-files`. */
export function scanTracked() {
  let files;
  try {
    files = execFileSync("git", ["ls-files", "-z"], {
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    })
      .split("\u0000")
      .filter(Boolean);
  } catch {
    return [];
  }
  const findings = [];
  for (const rel of files) {
    findings.push(...scanFile(resolve(ROOT, rel), rel));
  }
  return findings;
}

/** Scan added lines in a Git range; falls back to tracked files on a bad range. */
export function scanGitRange(range) {
  let diff;
  try {
    diff = execFileSync(
      "git",
      ["diff", "--unified=0", "--no-color", "--no-ext-diff", range],
      { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
    );
  } catch {
    return { findings: scanTracked(), fallback: true };
  }
  const findings = [];
  for (const { file, line, text } of parseUnifiedDiff(diff)) {
    const skipGeneric = isTestLike(file);
    findings.push(...scanLine(text, file, line, { skipGeneric }));
  }
  return { findings, fallback: false };
}

function dedupe(findings) {
  const seen = new Set();
  const out = [];
  for (const f of findings) {
    const key = `${f.file}:${f.line}:${f.rule}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(f);
  }
  return out;
}

function main() {
  const args = process.argv.slice(2);
  const json = args.includes("--json");
  const rangeIdx = args.indexOf("--range");
  const range = rangeIdx >= 0 ? args[rangeIdx + 1] : null;
  const pathIdx = args.indexOf("--path");
  const pathArg = pathIdx >= 0 ? args[pathIdx + 1] : null;
  const onlyBuild = args.includes("--build");
  const onlyPublic = args.includes("--public");

  let findings = [];
  let fallback = false;

  if (pathArg) {
    findings = scanDirectory(pathArg);
  } else if (range) {
    const res = scanGitRange(range);
    findings = res.findings;
    fallback = res.fallback;
  } else if (onlyBuild) {
    for (const d of BUILD_DIRS) if (existsSync(resolve(ROOT, d))) findings.push(...scanDirectory(d));
  } else if (onlyPublic) {
    for (const d of PUBLIC_DIRS) if (existsSync(resolve(ROOT, d))) findings.push(...scanDirectory(d));
  } else {
    findings = scanTracked();
    for (const d of PUBLIC_DIRS) if (existsSync(resolve(ROOT, d))) findings.push(...scanDirectory(d));
    for (const d of BUILD_DIRS) if (existsSync(resolve(ROOT, d))) findings.push(...scanDirectory(d));
  }

  findings = dedupe(findings);

  if (json) {
    console.log(JSON.stringify({ count: findings.length, findings, fallback }, null, 2));
  } else {
    console.log("Secret scan");
    console.log("───────────");
    if (fallback) console.log("⚠ Git range unavailable; scanned tracked files instead.");
    if (findings.length) {
      console.log(`✗ ${findings.length} finding(s):`);
      for (const f of findings) console.log(`    ${f.file}:${f.line}  ${f.rule}`);
      console.log("  (values are never printed)");
    } else {
      console.log("✓ No secrets detected.");
    }
  }

  process.exit(findings.length === 0 ? 0 : 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
