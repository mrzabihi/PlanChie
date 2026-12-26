#!/usr/bin/env node
/**
 * SE06 — restore drill.
 *
 * Proves that a database upgraded with the latest migrations can be backed up
 * and restored into a disposable database with identical row counts and
 * constraints intact.
 *
 * Steps:
 *   1. `pg_dump --format=custom` the source database (DATABASE_URL).
 *   2. Create a disposable database (`<source>_restore_drill`).
 *   3. `pg_restore --no-owner --no-privileges` into it.
 *   4. Compare per-table row counts between source and restored DB.
 *   5. Compare constraint counts (pg_constraint) between source and restored DB.
 *   6. Write `docs/execution/se06-restore-evidence.json` with the result.
 *
 * Requires `pg_dump`, `pg_restore`, `psql` on PATH (present in CI's
 * postgres:16-alpine service container / ubuntu-latest postgresql-client).
 * Exits 0 with `skipped: true` when the tools are absent locally, so the
 * script is safe to run on a developer machine without Postgres.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const EVIDENCE = join(ROOT, "docs", "execution", "se06-restore-evidence.json");

function hasTool(name) {
  try {
    execFileSync(name, ["--version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function parseUrl(url) {
  const u = new URL(url);
  return {
    host: u.hostname,
    port: u.port || "5432",
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    database: u.pathname.replace(/^\//, ""),
  };
}

function psql(url, sql) {
  return execFileSync("psql", [url, "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], {
    encoding: "utf8",
  }).trim();
}

function tableCounts(url) {
  const tables = psql(
    url,
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename",
  )
    .split("\n")
    .filter(Boolean);
  const counts = {};
  for (const t of tables) {
    counts[t] = Number(psql(url, `SELECT count(*) FROM "${t}"`));
  }
  return counts;
}

function constraintCount(url) {
  return Number(
    psql(
      url,
      "SELECT count(*) FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace WHERE n.nspname = 'public'",
    ),
  );
}

function writeEvidence(evidence) {
  mkdirSync(dirname(EVIDENCE), { recursive: true });
  writeFileSync(EVIDENCE, JSON.stringify(evidence, null, 2) + "\n");
}

function main() {
  const sourceUrl = process.env.DATABASE_URL;
  if (!sourceUrl) {
    console.log("SE06 restore drill: DATABASE_URL not set — skipped.");
    writeEvidence({
      story: "SE06",
      startedAt: new Date().toISOString(),
      result: "skipped",
      reason: "DATABASE_URL not set (no local Postgres)",
      steps: [],
    });
    process.exit(0);
  }
  const missing = ["pg_dump", "pg_restore", "psql"].filter((t) => !hasTool(t));
  if (missing.length) {
    console.log(`SE06 restore drill: missing ${missing.join(", ")} — skipped.`);
    writeEvidence({
      story: "SE06",
      startedAt: new Date().toISOString(),
      result: "skipped",
      reason: `missing tools: ${missing.join(", ")}`,
      steps: [],
    });
    process.exit(0);
  }

  const src = parseUrl(sourceUrl);
  const drillDb = `${src.database}_restore_drill`;
  const adminUrl = `${src.host ? `postgres://${encodeURIComponent(src.user)}:${encodeURIComponent(src.password)}@${src.host}:${src.port}` : ""}/postgres`;
  const drillUrl = `${adminUrl.replace(/\/postgres$/, "")}/${drillDb}`;
  const dumpFile = join(ROOT, ".se06-restore-drill.dump");

  const startedAt = new Date().toISOString();
  const evidence = {
    story: "SE06",
    startedAt,
    sourceDatabase: src.database,
    drillDatabase: drillDb,
    steps: [],
    result: "fail",
  };

  try {
    // 1. Dump
    execFileSync("pg_dump", ["--format=custom", "--no-owner", "--no-privileges", "-f", dumpFile, sourceUrl], {
      stdio: "pipe",
    });
    evidence.steps.push({ step: "pg_dump", ok: true, bytes: existsSync(dumpFile) ? true : false });

    // 2. Create disposable DB (drop first if a previous drill left it behind)
    psql(adminUrl, `DROP DATABASE IF EXISTS "${drillDb}"`);
    psql(adminUrl, `CREATE DATABASE "${drillDb}"`);
    evidence.steps.push({ step: "create_drill_db", ok: true });

    // 3. Restore. The runner's pg_dump may be newer than the postgres:16
    // service (pg_dump 17+ emits `SET transaction_timeout = 0;`, which
    // Postgres 16 rejects). Render the dump to SQL, drop that one
    // version-specific SET line, and feed the rest to psql.
    const dumpSql = execFileSync("pg_restore", ["--no-owner", "--no-privileges", "-f", "-", dumpFile], {
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
    const filteredSql = dumpSql
      .split("\n")
      .filter((line) => !/^SET transaction_timeout = /.test(line))
      .join("\n");
    execFileSync("psql", [drillUrl, "-v", "ON_ERROR_STOP=1", "-q"], {
      input: filteredSql,
      stdio: ["pipe", "pipe", "pipe"],
    });
    evidence.steps.push({ step: "pg_restore", ok: true });

    // 4. Compare row counts
    const before = tableCounts(sourceUrl);
    const after = tableCounts(drillUrl);
    const mismatches = [];
    for (const t of Object.keys(before)) {
      if (before[t] !== after[t]) mismatches.push({ table: t, source: before[t], restored: after[t] });
    }
    evidence.tableCounts = { tables: Object.keys(before).length, mismatches };
    evidence.steps.push({ step: "row_counts", ok: mismatches.length === 0 });

    // 5. Compare constraint counts
    const cBefore = constraintCount(sourceUrl);
    const cAfter = constraintCount(drillUrl);
    evidence.constraints = { source: cBefore, restored: cAfter };
    evidence.steps.push({ step: "constraints", ok: cBefore === cAfter });

    evidence.result = mismatches.length === 0 && cBefore === cAfter ? "pass" : "fail";
  } catch (err) {
    evidence.error = String(err?.message ?? err);
    // execFileSync attaches the child's stderr; surface it so a CI failure is
    // diagnosable from the job log (the evidence file is not uploaded).
    const stderr = err?.stderr ? String(err.stderr).trim() : "";
    if (stderr) evidence.error += `\n${stderr}`;
    evidence.result = "fail";
    console.error(`SE06 restore drill error: ${evidence.error}`);
  } finally {
    try {
      psql(adminUrl, `DROP DATABASE IF EXISTS "${drillDb}"`);
    } catch {
      /* best effort */
    }
    try {
      if (existsSync(dumpFile)) execFileSync("rm", ["-f", dumpFile]);
    } catch {
      /* best effort */
    }
  }

  evidence.finishedAt = new Date().toISOString();
  mkdirSync(dirname(EVIDENCE), { recursive: true });
  writeFileSync(EVIDENCE, JSON.stringify(evidence, null, 2) + "\n");
  console.log(`SE06 restore drill: ${evidence.result} (${evidence.steps.length} steps)`);
  if (evidence.result !== "pass") process.exit(1);
}

main();
