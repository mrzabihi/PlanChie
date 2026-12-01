import { NextResponse, type NextRequest } from "next/server";
import { hasHostRouting, normalizeHost, SERVER_HOSTS, PUBLIC_ORIGINS } from "@/lib/config/domains";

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
];

/** Paths that belong to the landing surface. */
const LANDING_PATH_PREFIXES = ["/about", "/pricing", "/blog", "/contact", "/legal"];

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function middleware(req: NextRequest) {
  // Local dev / single-origin: no host split, nothing to do.
  if (!hasHostRouting()) return NextResponse.next();

  const host = normalizeHost(req.headers.get("host"));
  const landingHost = normalizeHost(SERVER_HOSTS.landing);
  const appHost = normalizeHost(SERVER_HOSTS.app);
  const { pathname, search } = req.nextUrl;

  const onLanding = host === landingHost;
  const onApp = host === appHost;

  // Unknown host: let it through (e.g. health checks, preview URLs).
  if (!onLanding && !onApp) return NextResponse.next();

  // ── Landing host ──────────────────────────────────────────────
  if (onLanding) {
    // App-only paths on the landing host → send to the app origin.
    if (matchesPrefix(pathname, APP_PATH_PREFIXES)) {
      const url = new URL(`${pathname}${search}`, PUBLIC_ORIGINS.app);
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  // ── App host ──────────────────────────────────────────────────
  if (onApp) {
    // The app root is the dashboard, not the marketing landing.
    if (pathname === "/") {
      const url = req.nextUrl.clone();
      url.pathname = "/home";
      return NextResponse.redirect(url);
    }
    // Landing-only paths on the app host → send to the landing origin.
    if (matchesPrefix(pathname, LANDING_PATH_PREFIXES)) {
      const url = new URL(`${pathname}${search}`, PUBLIC_ORIGINS.landing);
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  // Run on everything except Next internals and static assets.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons/|brand/|sw.js|manifest.webmanifest).*)"],
};
