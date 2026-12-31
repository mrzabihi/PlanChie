#!/usr/bin/env node
/**
 * Static security gate.
 *
 * Checks the things that are cheap to verify statically and expensive to get
 * wrong in review:
 *   1. Hardcoded secrets (API keys, private keys, long literal tokens).
 *   2. Wildcard CORS with credentials.
 *   3. Insecure cookie flags (missing httpOnly / secure / sameSite).
 *   4. API routes that appear to lack any auth check (heuristic report).
 *
 * This is a guardrail, not a proof. It complements gitleaks and `pnpm audit`.
 * Exit code 1 on a hard failure (1–3). Item 4 is a warning list, not a failure,
 * because some routes are intentionally public (health, config, shell).
 *
 * Usage: node scripts/audit-security.mjs [--json]
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, extname } from "node:path";

const ROOT = process.cwd();
const SCAN_DIRS = ["apps/web/src", "apps/admin/src", "packages/core/src", "packages/db/src"];
const EXTS = new Set([".ts", ".tsx", ".js", ".mjs"]);

/** Routes that are intentionally public — no session required. */
const PUBLIC_ROUTES = new Set([
  "apps/web/src/app/api/health/route.ts",
  "apps/web/src/app/api/ready/route.ts",
  "apps/web/src/app/api/neshan/config/route.ts",
  "apps/web/src/app/api/invites/[id]/shell/route.ts",
  "apps/web/src/app/api/auth/otp/request/route.ts",
  "apps/web/src/app/api/auth/otp/verify/route.ts",
  "apps/web/src/app/api/dev/maintenance/route.ts",
  "apps/admin/src/app/api/auth/login/route.ts",
  "apps/admin/src/app/api/auth/me/route.ts",
  "apps/admin/src/app/api/setup/complete/route.ts",
  // Public by design: logout clears a cookie; discovery is rate-limited and
  // public; invite read/unlock are the public invite flow (rate-limited);
  // Neshan proxies keep the key server-side and are public; weather is public.
  "apps/web/src/app/api/auth/logout/route.ts",
  "apps/admin/src/app/api/auth/logout/route.ts",
  "apps/web/src/app/api/discovery/route.ts",
  // Public by design: discovery analytics ingest is rate-limited per IP and
  // accepts only the allowlisted non-identifying payload (success events are
  // refused here and recorded only from server-confirmed write routes).
  "apps/web/src/app/api/discovery/events/route.ts",
  "apps/web/src/app/api/search/route.ts",
  "apps/web/src/app/api/invites/[id]/route.ts",
  "apps/web/src/app/api/invites/[id]/unlock/route.ts",
  "apps/web/src/app/api/neshan/direction/route.ts",
  "apps/web/src/app/api/neshan/geocode/route.ts",
  "apps/web/src/app/api/neshan/region/provinces/route.ts",
  "apps/web/src/app/api/neshan/region/[provinceId]/cities/route.ts",
  "apps/web/src/app/api/neshan/reverse/route.ts",
  "apps/web/src/app/api/neshan/search/route.ts",
  "apps/web/src/app/api/weather/route.ts",
  // Public by design: the VAPID *public* key is not a secret (it is sent to the
  // push service in every request) and the browser needs it before subscribing.
  "apps/web/src/app/api/notifications/push-config/route.ts",
]);

const AUTH_MARKERS = [
  "getCurrentUser",
  "requireUser",
  "getCurrentAdmin",
  "isInternalAdminAuthorized",
  "ADMIN_SERVICE_TOKEN",
  "CRON_SECRET",
  "validateAdminSession",
  "requireAdmin",
  "runMagazineAction",
  "requirePermission",
  "permissionsForRoles",
  "readSessionToken",
];

const findings = { secrets: [], cors: [], cookies: [], unauthRoutes: [] };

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

/** 1. Hardcoded-secret patterns. */
const SECRET_PATTERNS = [
  { re: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/, why: "private key block" },
  { re: /\bsk-[A-Za-z0-9]{20,}\b/, why: "OpenAI-style secret key" },
  { re: /\bAKIA[0-9A-Z]{16}\b/, why: "AWS access key id" },
  { re: /\bghp_[A-Za-z0-9]{30,}\b/, why: "GitHub personal access token" },
  { re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/, why: "Slack token" },
  {
    re: /(?:secret|password|api[_-]?key|token)\s*[:=]\s*["'][A-Za-z0-9_\-+/=]{24,}["']/i,
    why: "long literal assigned to a secret-named field",
  },
];

/** 2. Wildcard CORS with credentials. */
const CORS_WILDCARD = /Access-Control-Allow-Origin["']?\s*[:,]\s*["']\*/;

/** 3. Cookie flags — flag a set-cookie object missing httpOnly or secure. */
function checkCookieFlags(rel, line, i) {
  // Only inspect lines that look like cookie option objects.
  if (!/sameSite|httpOnly|secure/.test(line)) return;
  // Heuristic: a cookie options object spans a few lines; we check the file
  // once for the presence of each flag near a `cookies().set` call.
  return;
}

function main() {
  const json = process.argv.includes("--json");
  const files = [];
  for (const d of SCAN_DIRS) walk(join(ROOT, d), files);

  for (const file of files) {
    const rel = relative(ROOT, file).replace(/\\/g, "/");
    const src = readFileSync(file, "utf8");
    const lines = src.split(/\r?\n/);

    // 1. secrets — skip test files (fixtures are not real secrets) and comments.
    const isTest = /\.test\.ts$/.test(rel);
    if (!isTest) {
      lines.forEach((line, i) => {
        if (/^\s*\/\//.test(line)) return; // skip comments
        for (const p of SECRET_PATTERNS) {
          if (p.re.test(line)) {
            findings.secrets.push({ file: rel, line: i + 1, why: p.why });
          }
        }
      });
    }

    // 2. wildcard CORS
    lines.forEach((line, i) => {
      if (CORS_WILDCARD.test(line)) {
        findings.cors.push({ file: rel, line: i + 1 });
      }
    });

    // 3. cookie flags — check files that set cookies (skip test fixtures)
    if (!isTest && /cookies\(\)\.set|\.set\(\s*["'][\w-]*session/.test(src)) {
      const hasHttpOnly = /httpOnly:\s*true/.test(src);
      const hasSecure = /secure:\s*(?:true|process\.env\.NODE_ENV\s*===\s*["']production["'])/.test(src);
      const hasSameSite = /sameSite:\s*["'](?:lax|strict)["']/.test(src);
      if (!hasHttpOnly || !hasSecure || !hasSameSite) {
        findings.cookies.push({
          file: rel,
          missing: [
            !hasHttpOnly && "httpOnly",
            !hasSecure && "secure",
            !hasSameSite && "sameSite",
          ].filter(Boolean),
        });
      }
    }

    // 4. API routes without an auth marker
    if (/\/api\/.*\/route\.ts$/.test(rel) && !PUBLIC_ROUTES.has(rel)) {
      const hasAuth = AUTH_MARKERS.some((m) => src.includes(m));
      if (!hasAuth) findings.unauthRoutes.push({ file: rel });
    }
  }

  const hardFailures =
    findings.secrets.length + findings.cors.length + findings.cookies.length;

  if (json) {
    console.log(JSON.stringify({ hardFailures, ...findings }, null, 2));
  } else {
    const line = (s) => console.log(s);
    line("Security audit");
    line("──────────────");

    if (findings.secrets.length) {
      line(`✗ Hardcoded secrets: ${findings.secrets.length}`);
      for (const f of findings.secrets) line(`    ${f.file}:${f.line}  (${f.why})`);
    } else line("✓ No hardcoded secrets detected.");

    if (findings.cors.length) {
      line(`✗ Wildcard CORS: ${findings.cors.length}`);
      for (const f of findings.cors) line(`    ${f.file}:${f.line}`);
    } else line("✓ No wildcard CORS.");

    if (findings.cookies.length) {
      line(`✗ Insecure cookie flags: ${findings.cookies.length}`);
      for (const f of findings.cookies) line(`    ${f.file}  missing: ${f.missing.join(", ")}`);
    } else line("✓ Cookie flags look secure.");

    if (findings.unauthRoutes.length) {
      line(`⚠ API routes with no detected auth marker: ${findings.unauthRoutes.length}`);
      for (const f of findings.unauthRoutes) line(`    ${f.file}`);
      line("  (Review each: some may be intentionally public.)");
    } else line("✓ Every non-public API route has an auth marker.");

    line("");
    line(hardFailures === 0 ? "✓ Security audit passed." : `✗ ${hardFailures} hard failure(s).`);
  }

  process.exit(hardFailures === 0 ? 0 : 1);
}

main();
