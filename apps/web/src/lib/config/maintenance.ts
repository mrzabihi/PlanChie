/**
 * Maintenance mode — a self-contained, server-side kill-switch for the whole
 * surface (or a scoped subset). It is OFF by default and is read by the edge
 * middleware so the 503 works even when the app/database are unreachable.
 *
 * Activation (production): env vars only — a public build flag or localStorage
 * is NOT an activation source.
 *   MAINTENANCE_MODE=1|on|true
 *   MAINTENANCE_SCOPE=all|landing|app          (default all)
 *   MAINTENANCE_START / MAINTENANCE_END        (optional, ISO-8601 UTC)
 *   MAINTENANCE_RETRY_AFTER=seconds            (optional)
 *
 * Local/dev testing: a `globalThis.__planchieMaintenance` override is honoured
 * so the gate can be proven on :3000 without editing env. It is dev-only by
 * convention and never read from user input.
 */

export type MaintenanceScope = "all" | "landing" | "app";
export type MaintenanceSurface = "landing" | "app";

export interface MaintenanceConfig {
  active: boolean;
  scope: MaintenanceScope;
  startAt: number | null;
  endAt: number | null;
  retryAfter: number | null;
  /** Optional human-readable note (trusted server config only). */
  message: string | null;
  source: "env" | "override";
}

const TRUEISH = new Set(["1", "on", "true", "yes"]);

/** Assets + endpoints that must stay reachable during maintenance. */
const ALLOWED_PREFIXES = [
  "/planchie-v2/",
  "/fonts/",
  "/icons/",
  "/brand/",
  "/_next/static/",
  "/_next/image/",
  "/favicon.ico",
  "/sw.js",
  "/manifest.webmanifest",
  "/api/health",
  "/api/ready",
];

export function isMaintenanceAllowedPath(pathname: string): boolean {
  return ALLOWED_PREFIXES.some((p) => pathname.startsWith(p));
}

function toEpochMs(value: string | undefined): number | null {
  if (!value) return null;
  const t = Date.parse(value);
  return Number.isFinite(t) ? t : null;
}

function toRetryAfter(value: string | undefined): number | null {
  if (!value) return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
}

function parseScope(value: string | undefined): MaintenanceScope {
  if (value === "landing" || value === "app" || value === "all") return value;
  return "all";
}

interface Override {
  active?: boolean;
  scope?: MaintenanceScope;
  startAt?: number | null;
  endAt?: number | null;
  retryAfter?: number | null;
  message?: string | null;
}

export function readMaintenanceConfig(): MaintenanceConfig {
  const override = (globalThis as { __planchieMaintenance?: Override })
    .__planchieMaintenance;
  if (override && typeof override === "object") {
    return {
      active: override.active !== false,
      scope: override.scope ?? "all",
      startAt: override.startAt ?? null,
      endAt: override.endAt ?? null,
      retryAfter: override.retryAfter ?? null,
      message: override.message ?? null,
      source: "override",
    };
  }

  const mode = (process.env.MAINTENANCE_MODE ?? "").trim().toLowerCase();
  return {
    active: TRUEISH.has(mode),
    scope: parseScope(process.env.MAINTENANCE_SCOPE),
    startAt: toEpochMs(process.env.MAINTENANCE_START),
    endAt: toEpochMs(process.env.MAINTENANCE_END),
    retryAfter: toRetryAfter(process.env.MAINTENANCE_RETRY_AFTER),
    message: process.env.MAINTENANCE_MESSAGE?.trim() || null,
    source: "env",
  };
}

export function isMaintenanceActiveAt(
  cfg: MaintenanceConfig,
  nowMs: number,
): boolean {
  if (!cfg.active) return false;
  if (cfg.startAt !== null && nowMs < cfg.startAt) return false;
  if (cfg.endAt !== null && nowMs >= cfg.endAt) return false;
  return true;
}

export function maintenanceApplies(
  cfg: MaintenanceConfig,
  surface: MaintenanceSurface,
): boolean {
  return cfg.scope === "all" || cfg.scope === surface;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Structured 503 body for API clients. Never fakes a payment/webhook success.
 */
export function buildMaintenanceJson(cfg: MaintenanceConfig): {
  body: string;
} {
  const payload: Record<string, unknown> = {
    error: {
      code: "MAINTENANCE",
      message: cfg.message ?? "سرویس موقتاً در حال به‌روزرسانی است",
    },
  };
  if (cfg.retryAfter !== null) payload.retryAfter = cfg.retryAfter;
  return { body: JSON.stringify(payload) };
}

/**
 * A small, dependency-free, RTL branded maintenance page. Inline CSS only —
 * no external script/tracking/font host. The animated mascot degrades to a
 * still frame under `prefers-reduced-motion`.
 */
export function buildMaintenanceHtml(cfg: MaintenanceConfig, retryPath: string): string {
  const retryHref = escapeHtml(retryPath || "/");
  const note = cfg.message ? `<p class="m-note">${escapeHtml(cfg.message)}</p>` : "";
  return `<!doctype html>
<html lang="fa-IR" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="theme-color" content="#1a1a1a" />
<title>داریم پلن‌چیه؟ رو به‌روز می‌کنیم</title>
<style>
@font-face{font-family:"Bonyan";src:url("/fonts/bonyan/Bonyan-Regular.woff2") format("woff2");font-weight:400;font-display:swap}
@font-face{font-family:"Bonyan";src:url("/fonts/bonyan/Bonyan-Medium.woff2") format("woff2");font-weight:500;font-display:swap}
@font-face{font-family:"Bonyan";src:url("/fonts/bonyan/Bonyan-Light.woff2") format("woff2");font-weight:300;font-display:swap}
:root{--bg:#f6f0e6;--ink:#1a1a1a;--muted:#6b5f4e;--gold:#c6a154;--border:#e5dcc8}
@media (prefers-color-scheme:dark){:root{--bg:#121212;--ink:#f6f0e6;--muted:#cbb183;--gold:#ead8a6;--border:#2e2a25}}
*{box-sizing:border-box}
html,body{margin:0;padding:0}
body{min-height:100svh;min-height:100dvh;display:grid;place-items:center;background:var(--bg);color:var(--ink);
  font-family:"Bonyan",system-ui,sans-serif;text-align:center;padding:32px 16px}
.m{max-width:34rem;display:flex;flex-direction:column;align-items:center}
.m img{width:clamp(180px,46vw,260px);height:auto;aspect-ratio:1;object-fit:contain;margin-bottom:20px}
.m .m-title{font-weight:300;font-size:clamp(1.5rem,5vw,2rem);margin:0 0 8px}
.m .m-sub{color:var(--muted);margin:0 0 8px;font-size:1rem}
.m .m-note{color:var(--muted);margin:0 0 16px;font-size:.9rem;line-height:1.9}
.m .m-actions{display:flex;flex-wrap:wrap;gap:12px;justify-content:center;margin-top:16px}
.m .m-btn{display:inline-block;background:var(--gold);color:#1a1a1a;text-decoration:none;font-weight:500;
  padding:12px 28px;border-radius:999px}
.m .m-btn--ghost{background:transparent;color:var(--ink);border:1px solid var(--border)}
.m .m-btn:focus-visible{outline:3px solid var(--gold);outline-offset:2px}
</style>
</head>
<body>
<main class="m">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="/planchie-v2/maintenance-still.webp" />
    <img src="/planchie-v2/maintenance.webp" width="720" height="720" alt="پلن‌چیه؟ در حال به‌روزرسانی" decoding="async" />
  </picture>
  <h1 class="m-title">داریم پلن‌چیه؟ رو به‌روز می‌کنیم</h1>
  <p class="m-sub">به‌زودی برمی‌گردیم</p>
  ${note}
  <div class="m-actions">
    <a class="m-btn" href="/home">برگردیم به صفحه خونه</a>
    <a class="m-btn m-btn--ghost" href="/discover">کشف پلن‌ها</a>
    <a class="m-btn m-btn--ghost" href="/auth?next=%2Fhome">ورود / ثبت‌نام</a>
  </div>
  <div class="m-actions">
    <a class="m-btn m-btn--ghost" href="${retryHref}">دوباره بررسی کن</a>
  </div>
</main>
</body>
</html>`;
}
