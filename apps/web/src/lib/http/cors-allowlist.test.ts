/**
 * P1-6 — CORS allowlist contract.
 *
 * The app never emits a wildcard `Access-Control-Allow-Origin`, and the
 * middleware rejects a cross-origin mutating request before any handler runs.
 */
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, extname } from "node:path";
import { NextRequest } from "next/server";
import { middleware } from "@/middleware";

const ROOT = process.cwd();
const SCAN_DIRS = ["apps/web/src", "apps/admin/src", "packages/core/src"];
const EXTS = new Set([".ts", ".tsx", ".js", ".mjs"]);

function walk(dir: string, out: string[]): void {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  for (const name of entries) {
    if (name === "node_modules" || name === "dist" || name === ".next") continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (EXTS.has(extname(name))) out.push(full);
  }
}

describe("P1-6 — CORS allowlist", () => {
  it("never emits a wildcard Access-Control-Allow-Origin in source", () => {
    const files: string[] = [];
    for (const d of SCAN_DIRS) walk(join(ROOT, d), files);
    const offenders: string[] = [];
    for (const file of files) {
      if (/\.test\.ts$/.test(file)) continue;
      const src = readFileSync(file, "utf8");
      if (/Access-Control-Allow-Origin["']?\s*[:,]\s*["']\*/.test(src)) offenders.push(file);
    }
    expect(offenders).toEqual([]);
  });

  it("rejects a cross-origin mutating API request in middleware", () => {
    const req = new NextRequest("http://localhost:3000/api/tickets", {
      method: "POST",
      headers: { origin: "https://evil.example" },
    });
    const res = middleware(req);
    expect(res.status).toBe(403);
  });

  it("allows a same-origin mutating API request through the origin guard", () => {
    const req = new NextRequest("http://localhost:3000/api/tickets", {
      method: "POST",
      headers: { origin: "http://localhost:3000" },
    });
    const res = middleware(req);
    expect(res.status).not.toBe(403);
  });
});
