import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  buildMaintenanceHtml,
  buildMaintenanceJson,
  isMaintenanceActiveAt,
  isMaintenanceAllowedPath,
  maintenanceApplies,
  readMaintenanceConfig,
} from "./maintenance";

const ENV_KEYS = [
  "MAINTENANCE_MODE",
  "MAINTENANCE_SCOPE",
  "MAINTENANCE_START",
  "MAINTENANCE_END",
  "MAINTENANCE_RETRY_AFTER",
  "MAINTENANCE_MESSAGE",
] as const;

function clearOverride() {
  delete (globalThis as { __planchieMaintenance?: unknown }).__planchieMaintenance;
}

beforeEach(() => {
  clearOverride();
  for (const k of ENV_KEYS) delete process.env[k];
});

afterEach(() => {
  clearOverride();
  for (const k of ENV_KEYS) delete process.env[k];
});

describe("readMaintenanceConfig", () => {
  it("is OFF by default (no env, no override)", () => {
    const cfg = readMaintenanceConfig();
    expect(cfg.active).toBe(false);
    expect(cfg.source).toBe("env");
  });

  it("activates from env MAINTENANCE_MODE", () => {
    process.env.MAINTENANCE_MODE = "1";
    expect(readMaintenanceConfig().active).toBe(true);
  });

  it("parses scope and retry-after", () => {
    process.env.MAINTENANCE_MODE = "on";
    process.env.MAINTENANCE_SCOPE = "app";
    process.env.MAINTENANCE_RETRY_AFTER = "60";
    const cfg = readMaintenanceConfig();
    expect(cfg.scope).toBe("app");
    expect(cfg.retryAfter).toBe(60);
  });

  it("honours the dev override over env", () => {
    process.env.MAINTENANCE_MODE = "0";
    (globalThis as { __planchieMaintenance?: unknown }).__planchieMaintenance = {
      active: true,
      scope: "landing",
    };
    const cfg = readMaintenanceConfig();
    expect(cfg.active).toBe(true);
    expect(cfg.scope).toBe("landing");
    expect(cfg.source).toBe("override");
  });
});

describe("isMaintenanceActiveAt", () => {
  const base = { active: true, scope: "all" as const, startAt: null, endAt: null, retryAfter: null, message: null, source: "env" as const };

  it("respects the start/end window", () => {
    const cfg = { ...base, startAt: 1000, endAt: 2000 };
    expect(isMaintenanceActiveAt(cfg, 999)).toBe(false);
    expect(isMaintenanceActiveAt(cfg, 1500)).toBe(true);
    expect(isMaintenanceActiveAt(cfg, 2000)).toBe(false);
  });
});

describe("maintenanceApplies", () => {
  const cfg = { active: true, scope: "app" as const, startAt: null, endAt: null, retryAfter: null, message: null, source: "env" as const };
  it("applies scoped", () => {
    expect(maintenanceApplies(cfg, "app")).toBe(true);
    expect(maintenanceApplies(cfg, "landing")).toBe(false);
  });
  it("applies to both when scope is all", () => {
    const all = { ...cfg, scope: "all" as const };
    expect(maintenanceApplies(all, "landing")).toBe(true);
  });
});

describe("isMaintenanceAllowedPath", () => {
  it("keeps assets and health endpoints reachable", () => {
    expect(isMaintenanceAllowedPath("/planchie-v2/maintenance.webp")).toBe(true);
    expect(isMaintenanceAllowedPath("/fonts/bonyan/Bonyan-Regular.woff2")).toBe(true);
    expect(isMaintenanceAllowedPath("/sw.js")).toBe(true);
    expect(isMaintenanceAllowedPath("/api/health")).toBe(true);
    expect(isMaintenanceAllowedPath("/api/ready")).toBe(true);
  });
  it("gates normal pages and API", () => {
    expect(isMaintenanceAllowedPath("/")).toBe(false);
    expect(isMaintenanceAllowedPath("/discover")).toBe(false);
    expect(isMaintenanceAllowedPath("/api/plans")).toBe(false);
  });
});

describe("buildMaintenanceJson / buildMaintenanceHtml", () => {
  const cfg = { active: true, scope: "all" as const, startAt: null, endAt: null, retryAfter: 30, message: "به‌روزرسانی", source: "env" as const };

  it("returns a structured MAINTENANCE code", () => {
    const json = JSON.parse(buildMaintenanceJson(cfg).body);
    expect(json.error.code).toBe("MAINTENANCE");
    expect(json.retryAfter).toBe(30);
  });

  it("renders branded HTML with the retry link and escapes it", () => {
    const html = buildMaintenanceHtml(cfg, "/discover?x=1&y=2");
    expect(html).toContain("پلن‌چیه؟");
    expect(html).toContain('href="/discover?x=1&amp;y=2"');
    expect(html).toContain("prefers-reduced-motion");
  });
});
