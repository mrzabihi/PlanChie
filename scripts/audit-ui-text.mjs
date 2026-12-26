#!/usr/bin/env node
/**
 * Persian UI-text punctuation audit.
 *
 * Owner mandate: user-visible Persian text must NOT
 *   • end a sentence with the Latin full stop `.`,
 *   • contain a Latin `.` inside the sentence,
 *   • use `-`, `–`, or `—` as a sentence/clause separator.
 *
 * This script scans JSX/TSX string literals and JSX text nodes, plus locale
 * files, and reports violations with file + line + the offending text. It is
 * deliberately conservative: it only inspects strings that contain Persian
 * letters, so code, ids, routes, URLs, versions, and package names are ignored.
 *
 * Technical exceptions (a real URL, a file path, a username, a version) are
 * allowed via a narrow, documented allowlist below — never a blanket skip.
 *
 * Usage: node scripts/audit-ui-text.mjs [--json]
 * Exit code 1 if any violation is found.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, extname } from "node:path";

const ROOT = process.cwd();
const SCAN_DIRS = ["apps/web/src", "apps/admin/src", "packages/core/src"];
const EXTS = new Set([".tsx", ".ts", ".jsx", ".js"]);

/** Persian/Arabic letter range. A string must contain one to be "UI text". */
const PERSIAN = /[\u0600-\u06FF]/;

/**
 * Narrow, documented allowlist. Each entry is a substring that may legitimately
 * contain a Latin dot or dash because it is technical, not prose. Keep this
 * list tiny and justified.
 */
const ALLOWLIST = [
  // Real domains / URLs that appear in copy as literal addresses.
  "planchie.com",
  "app.planchie.com",
  // Version-like tokens.
  "v1",
  "v2",
  // File/route fragments that are shown as technical references.
  "/plans/",
  "/tickets/",
  "/invite/",
  // The downloaded share-card filename, shown to the user as a technical
  // reference (owner-required exact name).
  "planchie-passport-story.png",
  // The local env filename shown in a developer-facing error message.
  ".env.local",
];

/** Lines that are clearly not user-visible prose. */
const SKIP_LINE = [
  /^\s*\/\//, // line comment
  /^\s*\*/, // block comment body
  /^\s*\/\*/, // block comment start
  /^\s*import\s/, // import
  /^\s*export\s+type\s/, // type export
  /^\s*type\s/, // type alias
  /^\s*interface\s/, // interface
  /className=/, // CSS class strings
  /data-[\w-]+=/, // data attributes
  /aria-[\w-]+=/, // aria attributes (ids/roles)
  /href=/, // links
  /src=/, // asset paths
  /id=/, // element ids
  /key=/, // react keys
  /placeholder="[^"]*[A-Za-z0-9._/-]+"/, // technical placeholders
];

function isAllowed(text) {
  return ALLOWLIST.some((a) => text.includes(a));
}

/**
 * Extract candidate user-visible strings from a source line.
 * Returns [{ text, kind }] where kind is "string" or "jsx-text".
 */
function extractStrings(line) {
  const out = [];

  // Quoted string literals (single, double, backtick). Keep it simple: no
  // nested-escape gymnastics — UI copy rarely needs them.
  const strRe = /(["'`])((?:\\.|(?!\1).)*)\1/g;
  let m;
  while ((m = strRe.exec(line)) !== null) {
    // A template literal may embed JS expressions (`${article.title}`). Those
    // are code, not visible text — strip them so a property-access dot inside
    // an expression is not mistaken for a sentence full stop.
    const text = m[2].replace(/\$\{[^}]*\}/g, " ");
    out.push({ text, kind: "string" });
  }

  // JSX text nodes: text between > and < that is not a tag. Only when the line
  // looks like JSX (contains a tag) and the text has Persian.
  const jsxRe = />([^<>{}]+)</g;
  while ((m = jsxRe.exec(line)) !== null) {
    const t = m[1].trim();
    if (t) out.push({ text: t, kind: "jsx-text" });
  }

  return out;
}

/** Does `text` violate the punctuation rule? Returns a reason or null. */
function violation(text) {
  if (!PERSIAN.test(text)) return null;
  if (isAllowed(text)) return null;

  // Latin full stop anywhere (end or middle).
  if (text.includes(".")) {
    // Ignore a dot that is part of an allowlisted technical token already
    // handled above; anything left is a real violation.
    return "Latin full stop '.'";
  }
  // Dash used as a separator. A dash inside a word (rare) is still flagged;
  // the fix is to rewrite, which is the intent.
  if (/[–—]/.test(text)) return "en/em dash '–'/'—'";
  if (/(^|\s)-(\s|$)/.test(text) || /\s-\s/.test(text)) {
    return "hyphen '-' used as separator";
  }
  return null;
}

function walk(dir, files) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  for (const name of entries) {
    if (name === "node_modules" || name === "dist" || name === ".next") continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, files);
    else if (EXTS.has(extname(name))) files.push(full);
  }
}

function main() {
  const json = process.argv.includes("--json");
  const files = [];
  for (const d of SCAN_DIRS) walk(join(ROOT, d), files);

  const findings = [];
  for (const file of files) {
    const rel = relative(ROOT, file).replace(/\\/g, "/");
    const lines = readFileSync(file, "utf8").split(/\r?\n/);
    lines.forEach((line, i) => {
      if (SKIP_LINE.some((re) => re.test(line))) return;
      for (const { text, kind } of extractStrings(line)) {
        const reason = violation(text);
        if (reason) {
          findings.push({ file: rel, line: i + 1, kind, reason, text: text.trim() });
        }
      }
    });
  }

  if (json) {
    console.log(JSON.stringify({ count: findings.length, findings }, null, 2));
  } else if (findings.length === 0) {
    console.log("✓ UI-text audit: no punctuation violations found.");
  } else {
    console.log(`✗ UI-text audit: ${findings.length} violation(s)\n`);
    for (const f of findings) {
      console.log(`  ${f.file}:${f.line}  [${f.reason}]`);
      console.log(`    ${f.text}`);
    }
    console.log(
      "\nFix: rewrite the Persian copy without a Latin '.' or a dash separator.",
    );
  }

  process.exit(findings.length === 0 ? 0 : 1);
}

main();
