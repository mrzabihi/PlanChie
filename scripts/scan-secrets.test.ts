import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  isTestLike,
  parseUnifiedDiff,
  scanDirectory,
  scanLine,
  scanTracked,
} from "./scan-secrets.mjs";

/**
 * SE02 — «از افشای کلید جلوگیری کنم».
 *
 * Given a fake marked key sits in a temporary fixture, when I run the scan of
 * a Git range, build output and a public file, then the fake sample is
 * detected and the test build stops; after cleanup the real scan runs without
 * printing the value.
 */

const SCRIPT = resolve(process.cwd(), "scripts/scan-secrets.mjs");

/** Build a fake key at runtime so this test file never contains a literal. */
function fakeKey() {
  return ["sk", "-", "FAKE".repeat(6)].join("");
}

const tempDirs: string[] = [];
function tempDir(prefix: string) {
  const d = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(d);
  return d;
}

afterEach(() => {
  while (tempDirs.length) {
    const d = tempDirs.pop();
    if (d) rmSync(d, { recursive: true, force: true });
  }
});

function run(args: string[], cwd = process.cwd()) {
  return spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd,
    encoding: "utf8",
  });
}

describe("SE02 — fake key in a temporary fixture is detected", () => {
  it("flags a fake key in a public file and exits 1 (build stops)", () => {
    const dir = tempDir("planchie-se02-public-");
    mkdirSync(join(dir, "public"), { recursive: true });
    writeFileSync(join(dir, "public", "app.js"), `const k = "${fakeKey()}";\n`);

    const res = run(["--path", join(dir, "public"), "--json"]);
    expect(res.status).toBe(1);
    const out = JSON.parse(res.stdout) as { count: number; findings: { rule: string }[] };
    expect(out.count).toBe(1);
    expect(out.findings[0]?.rule).toBe("openai-key");
  });

  it("flags a fake key in build output", () => {
    const dir = tempDir("planchie-se02-build-");
    mkdirSync(join(dir, ".next-build", "static"), { recursive: true });
    writeFileSync(
      join(dir, ".next-build", "static", "chunk.js"),
      `export const k = "${fakeKey()}";\n`,
    );

    const res = run(["--path", join(dir, ".next-build"), "--json"]);
    expect(res.status).toBe(1);
    const out = JSON.parse(res.stdout) as { count: number };
    expect(out.count).toBe(1);
  });

  it("flags a fake key added in a Git range", () => {
    const repo = tempDir("planchie-se02-git-");
    const git = (...args: string[]) =>
      execFileSync("git", args, { cwd: repo, encoding: "utf8" });
    git("init", "-q");
    git("config", "user.email", "se02@example.test");
    git("config", "user.name", "SE02");
    writeFileSync(join(repo, "README.md"), "clean\n");
    git("add", ".");
    git("commit", "-q", "-m", "base");
    writeFileSync(join(repo, "config.ts"), `export const key = "${fakeKey()}";\n`);
    git("add", ".");
    git("commit", "-q", "-m", "leak");

    const res = run(["--range", "HEAD~1..HEAD", "--json"], repo);
    expect(res.status).toBe(1);
    const out = JSON.parse(res.stdout) as {
      count: number;
      findings: { file: string; rule: string }[];
    };
    expect(out.count).toBe(1);
    expect(out.findings[0]?.file).toBe("config.ts");
    expect(out.findings[0]?.rule).toBe("openai-key");
  });

  it("never prints the matched value in text or JSON output", () => {
    const dir = tempDir("planchie-se02-noprint-");
    writeFileSync(join(dir, "leak.ts"), `const k = "${fakeKey()}";\n`);

    const text = run(["--path", dir]);
    const json = run(["--path", dir, "--json"]);
    expect(text.status).toBe(1);
    expect(json.status).toBe(1);
    expect(text.stdout).not.toContain(fakeKey());
    expect(json.stdout).not.toContain(fakeKey());
    expect(text.stdout).toContain("leak.ts:1");
  });

  it("after cleanup the real repository scan is clean and exits 0", () => {
    const res = run(["--json"]);
    expect(res.status).toBe(0);
    const out = JSON.parse(res.stdout) as { count: number; findings: unknown[] };
    expect(out.count).toBe(0);
    expect(out.findings).toEqual([]);
  });
});

describe("SE02 — scanner rules", () => {
  it("detects strong provider shapes without returning the value", () => {
    const findings = scanLine(`const k = "${fakeKey()}";`, "a.ts", 3);
    expect(findings).toEqual([{ file: "a.ts", line: 3, rule: "openai-key" }]);
    expect(JSON.stringify(findings)).not.toContain(fakeKey());
  });

  it("skips the generic secret-assignment rule in test-like files", () => {
    const line = `const password = "${"x".repeat(30)}";`;
    expect(scanLine(line, "packages/core/src/a.test.ts", 1, { skipGeneric: true })).toEqual([]);
    expect(scanLine(line, "packages/core/src/a.ts", 1, { skipGeneric: false })).toEqual([
      { file: "packages/core/src/a.ts", line: 1, rule: "secret-assignment" },
    ]);
  });

  it("classifies test files and e2e scripts as test-like", () => {
    expect(isTestLike("packages/core/src/a.test.ts")).toBe(true);
    expect(isTestLike("scripts/e2e-admin-login.mjs")).toBe(true);
    expect(isTestLike("apps/web/src/app/page.tsx")).toBe(false);
  });

  it("parses added lines from a unified diff with new line numbers", () => {
    const diff = [
      "diff --git a/x.ts b/x.ts",
      "--- a/x.ts",
      "+++ b/x.ts",
      "@@ -1,2 +1,3 @@",
      " keep",
      "+added",
      " tail",
    ].join("\n");
    expect(parseUnifiedDiff(diff)).toEqual([{ file: "x.ts", line: 2, text: "added" }]);
  });

  it("scanDirectory finds a private key block", () => {
    const dir = tempDir("planchie-se02-pem-");
    // Build the marker at runtime so this test file never contains a literal.
    const marker = ["-----BEGIN", "PRIVATE KEY-----"].join(" ");
    writeFileSync(join(dir, "id.txt"), `${marker}\nabc\n`);
    const findings = scanDirectory(dir);
    expect(findings.some((f) => f.rule === "private-key")).toBe(true);
  });

  it("scanTracked returns no findings on the real repository", () => {
    expect(scanTracked()).toEqual([]);
  });
});
