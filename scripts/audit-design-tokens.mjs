#!/usr/bin/env node
/**
 * Design-token gate: contrast + undefined-token + RTL invariants.
 *
 * Catches three classes of defect that typecheck/lint cannot:
 *
 *  1. UNDEFINED TOKENS — a `var(--color-x)` used in CSS with NO fallback and
 *     never defined in that app's globals. The browser silently drops the
 *     declaration, so a focus ring or a status colour can vanish. (This is how
 *     `--color-info-text`, `--color-text-primary`, `--text-md` shipped broken.)
 *     A token that is assigned locally (e.g. `--bucket-accent: …` on a rule) or
 *     used with a fallback (`var(--x, #fff)`) is not a defect.
 *
 *  2. CONTRAST — status text on its own tinted background must clear WCAG AA
 *     4.5:1 for normal text. The raw brand hues failed (info 2.43:1, sage
 *     3.89:1, pomegranate 4.22:1) until they were darkened.
 *
 *  3. RTL — the document root must declare `dir="rtl"` and `lang="fa"`.
 *
 * Usage: node scripts/audit-design-tokens.mjs [--json]
 * Exit code 1 if any violation is found.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, extname } from "node:path";

const ROOT = process.cwd();
const AA = 4.5;
const json = process.argv.includes("--json");
const violations = [];

// ── Colour math ────────────────────────────────────────────────────────────
function parseHex(hex) {
  const c = hex.replace("#", "").trim();
  if (c.length === 3) return [0, 1, 2].map((i) => parseInt(c[i] + c[i], 16));
  return [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16));
}
function relLum(hex) {
  const [r, g, b] = parseHex(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const l1 = relLum(a);
  const l2 = relLum(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

// ── Per-app token scopes ───────────────────────────────────────────────────
const APPS = [
  { name: "web", globals: "apps/web/src/app/globals.css", scan: "apps/web/src" },
  { name: "admin", globals: "apps/admin/src/app/globals.css", scan: "apps/admin/src" },
];

/** Tokens that look like ours (skip third-party / one-off vars like --mx). */
const OURS = /^--(color|space|radius|text|glass|nav|lg|shadow|gradient|font|z|ease|duration)-/;

function collectCss(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (entry === "node_modules" || entry === ".next") continue;
      collectCss(full, out);
    } else if (extname(entry) === ".css") {
      out.push(full);
    }
  }
  return out;
}

for (const app of APPS) {
  const cssFiles = collectCss(join(ROOT, app.scan));
  const globalsText = readFileSync(join(ROOT, app.globals), "utf8");

  // Defined = declared anywhere in globals OR assigned locally in any CSS file.
  const defined = new Set();
  for (const m of globalsText.matchAll(/(--[\w-]+)\s*:/g)) defined.add(m[1]);
  for (const f of cssFiles) {
    const text = readFileSync(f, "utf8");
    for (const m of text.matchAll(/(--[\w-]+)\s*:/g)) defined.add(m[1]);
  }

  // Undefined = used with NO fallback and never defined.
  const reported = new Set();
  for (const f of cssFiles) {
    const text = readFileSync(f, "utf8");
    for (const m of text.matchAll(/var\((--[\w-]+)\s*(,)?/g)) {
      const token = m[1];
      const hasFallback = Boolean(m[2]);
      if (hasFallback || defined.has(token) || !OURS.test(token)) continue;
      if (reported.has(token)) continue;
      reported.add(token);
      violations.push({ kind: "undefined-token", app: app.name, token });
    }
  }
}

// ── Contrast pairs (web app; the admin app has its own palette) ────────────
const webGlobals = readFileSync(join(ROOT, "apps/web/src/app/globals.css"), "utf8");
function tokensIn(selector) {
  const start = webGlobals.indexOf(selector);
  if (start === -1) return {};
  const open = webGlobals.indexOf("{", start);
  const close = webGlobals.indexOf("}", open);
  const body = webGlobals.slice(open + 1, close);
  const out = {};
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}
const day = tokensIn(":root");
const night = tokensIn('[data-theme="night"]');
function resolve(value, scope) {
  let v = (value ?? "").trim();
  let guard = 0;
  while (v.startsWith("var(") && guard++ < 10) {
    const name = v.slice(4, v.indexOf(")")).trim();
    v = (scope[name] ?? day[name] ?? "").trim();
  }
  return v;
}
const PAIRS = [
  ["--color-info", "--color-info-bg"],
  ["--color-success", "--color-success-bg"],
  ["--color-error", "--color-error-bg"],
  ["--color-text-subtle", "--color-bg"],
  ["--color-text-muted", "--color-bg"],
  ["--color-text", "--color-bg"],
];
for (const [scopeName, scope] of [
  ["day", day],
  ["night", night],
]) {
  for (const [fg, bg] of PAIRS) {
    const fgVal = resolve(scope[fg], scope);
    const bgVal = resolve(scope[bg], scope);
    if (!fgVal.startsWith("#") || !bgVal.startsWith("#")) continue;
    const ratio = contrast(fgVal, bgVal);
    if (ratio < AA) {
      violations.push({
        kind: "contrast",
        theme: scopeName,
        fg,
        bg,
        ratio: Number(ratio.toFixed(2)),
        required: AA,
      });
    }
  }
}

// ── RTL root invariant ─────────────────────────────────────────────────────
const layout = readFileSync(join(ROOT, "apps/web/src/app/layout.tsx"), "utf8");
if (!/dir="rtl"/.test(layout)) {
  violations.push({ kind: "rtl", detail: 'root <html> is missing dir="rtl"' });
}
if (!/lang="fa/.test(layout)) {
  violations.push({ kind: "rtl", detail: 'root <html> is missing lang="fa"' });
}

// ── Report ─────────────────────────────────────────────────────────────────
if (json) {
  console.log(JSON.stringify({ violations }, null, 2));
} else if (violations.length === 0) {
  console.log("✓ design tokens: no undefined tokens, all contrast pairs ≥ 4.5:1, RTL root intact");
} else {
  console.error(`✗ design tokens: ${violations.length} violation(s)\n`);
  for (const v of violations) {
    if (v.kind === "undefined-token") {
      console.error(`  • [${v.app}] undefined token ${v.token} (used with no fallback, never defined)`);
    } else if (v.kind === "contrast") {
      console.error(`  • [${v.theme}] ${v.fg} on ${v.bg} = ${v.ratio}:1 (needs ≥ ${v.required}:1)`);
    } else {
      console.error(`  • RTL: ${v.detail}`);
    }
  }
}

process.exit(violations.length === 0 ? 0 : 1);
