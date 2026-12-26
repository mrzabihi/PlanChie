import { NextResponse, type NextRequest } from "next/server";
import { hasHostRouting, normalizeHost, SERVER_HOSTS, PUBLIC_ORIGINS } from "@/lib/config/domains";
import { checkOrigin } from "@/lib/http/origin-guard";
import { buildWebCsp, createNonce } from "@/lib/http/csp";
import {
  buildMaintenanceHtml,
  buildMaintenanceJson,
  isMaintenanceActiveAt,
  isMaintenanceAllowedPath,
  maintenanceApplies,
  readMaintenanceConfig,
  type MaintenanceSurface,
} from "@/lib/config/maintenance";

/**
 * Host-based surface routing.
 *
 * Production (host routing configured via LANDING_HOST / APP_HOST):
 *   • On the landing host, the marketing page is served at `/`.
 *   • On the app host, `/` redirects to `/home` (the app dashboard).
 *   • App-only paths requested on the landing host are redirected to the app
 *     origin, preserving path + query.
 *   • Landing-only paths requested on the app host are redirected to the
 *     landing origin.
 *
 * Local development (no host routing): everything is one origin. The landing
 * is served at `/` and the app lives under its own paths, so no rewriting is
 * needed. This keeps `pnpm dev` working with zero configuration.
 *
 * The middleware never inspects cookies or tokens — auth stays in the app.
 */

/** Paths that belong to the app surface (product + auth + api). */
const APP_PATH_PREFIXES = [
  "/home",
  "/discover",
  "/plans",
  "/groups",
  "/profile",
  "/auth",
  "/offline",
  "/api",
  "/admin",
  "/magazine/write",
];

/** Paths that belong to the landing surface. */
const LANDING_PATH_PREFIXES = [
  "/about",
  "/pricing",
  "/blog",
  "/contact",
  "/legal",
  "/magazine",
];

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/**
 * SE04 — private app routes must never be stored by the browser HTTP cache or
 * a shared proxy. A cached authenticated HTML response (account A's passport)
 * could otherwise be replayed to account B after logout. Public surfaces
 * (landing, magazine, offline) are left untouched.
 */
const PRIVATE_CACHE_PREFIXES = [
  "/home",
  "/discover",
  "/plans",
  "/groups",
  "/profile",
  "/passport",
  "/settings",
  "/notifications",
  "/tickets",
  "/friends",
  "/invites",
  "/albums",
  "/calendar",
  "/map",
  "/scan",
  "/debts",
  "/support",
  "/admin",
  "/magazine/write",
  "/magazine/memory",
  "/auth",
];

function isPrivateCachePath(pathname: string): boolean {
  return matchesPrefix(pathname, PRIVATE_CACHE_PREFIXES);
}

function withPrivateNoStore(res: NextResponse, pathname: string): NextResponse {
  if (isPrivateCachePath(pathname)) {
    res.headers.set("Cache-Control", "private, no-store");
  }
  return res;
}

/** Which surface a path belongs to (independent of host routing). */
function surfaceForPath(pathname: string): MaintenanceSurface {
  return matchesPrefix(pathname, APP_PATH_PREFIXES) ? "app" : "landing";
}

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  // P0-1 — one nonce per request; Next reads it from the request CSP header
  // and stamps its bootstrap scripts, and the layout passes it to the three
  // inline scripts. The response carries the same policy.
  const nonce = createNonce();
  const csp = buildWebCsp(nonce, process.env.NODE_ENV !== "production");
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", csp);

  // SE04 — every pass-through on a private app route carries private, no-store.
  const next = () => {
    const res = NextResponse.next({ request: { headers: requestHeaders } });
    res.headers.set("Content-Security-Policy", csp);
    return withPrivateNoStore(res, pathname);
  };

  // ── CSRF / cross-origin guard for mutating API requests (SEC-H6 / S04).
  //    Runs first so a forged cross-site POST is rejected before any handler
  //    (or the maintenance gate) does work. Non-browser clients send no Origin
  //    and are allowed; a browser cross-origin POST always sends one. ──
  if (pathname === "/api" || pathname.startsWith("/api/")) {
    const guard = checkOrigin(req.method, req.url, req.headers);
    if (!guard.ok) {
      return new NextResponse(JSON.stringify(guard.body), {
        status: guard.status ?? 403,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
          "Content-Security-Policy": csp,
        },
      });
    }
  }

  // ── Maintenance gate (runs before host routing, so it works on a single
  //    origin too). Off by default; assets + health/ready stay reachable. ──
  const maintenance = readMaintenanceConfig();
  if (isMaintenanceActiveAt(maintenance, Date.now())) {
    if (isMaintenanceAllowedPath(pathname)) return next();

    const applies = maintenanceApplies(maintenance, surfaceForPath(pathname));
    if (applies) {
      const headers: Record<string, string> = {
        "Cache-Control": "no-store",
        "Content-Security-Policy": csp,
      };
      if (maintenance.retryAfter !== null) {
        headers["Retry-After"] = String(maintenance.retryAfter);
      }
      if (pathname === "/api" || pathname.startsWith("/api/")) {
        return new NextResponse(buildMaintenanceJson(maintenance).body, {
          status: 503,
          headers: { ...headers, "Content-Type": "application/json; charset=utf-8" },
        });
      }
      return new NextResponse(
        buildMaintenanceHtml(maintenance, `${pathname}${search}`),
        { status: 503, headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } },
      );
    }
  }

  // Local dev / single-origin: no host split, nothing to do.
  if (!hasHostRouting()) return next();

  const host = normalizeHost(req.headers.get("host"));
  const landingHost = normalizeHost(SERVER_HOSTS.landing);
  const appHost = normalizeHost(SERVER_HOSTS.app);

  const onLanding = host === landingHost;
  const onApp = host === appHost;

  // Unknown host: let it through (e.g. health checks, preview URLs).
  if (!onLanding && !onApp) return next();

  // ── Landing host ──────────────────────────────────────────────
  if (onLanding) {
    // App-only paths on the landing host → send to the app origin.
    if (matchesPrefix(pathname, APP_PATH_PREFIXES)) {
      const url = new URL(`${pathname}${search}`, PUBLIC_ORIGINS.app);
      return NextResponse.redirect(url);
    }
    return next();
  }

  // ── App host ──────────────────────────────────────────────────
  if (onApp) {
    // The app root is the dashboard, not the marketing landing.
    if (pathname === "/") {
      const url = req.nextUrl.clone();
      url.pathname = "/home";
      return NextResponse.redirect(url);
    }
    // App paths win over landing prefixes (e.g. /magazine/write is the app's
    // author studio while /magazine itself is the landing's public surface).
    if (matchesPrefix(pathname, APP_PATH_PREFIXES)) {
      return next();
    }
    // Landing-only paths on the app host → send to the landing origin.
    if (matchesPrefix(pathname, LANDING_PATH_PREFIXES)) {
      const url = new URL(`${pathname}${search}`, PUBLIC_ORIGINS.landing);
      return NextResponse.redirect(url);
    }
    return next();
  }

  return next();
}

export const config = {
  // Run on everything except Next internals and static assets.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons/|brand/|sw.js|manifest.webmanifest).*)"],
};
