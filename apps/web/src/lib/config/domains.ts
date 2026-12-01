/**
 * Centralized domain / origin configuration.
 *
 * PlanChie runs as ONE Next.js app that serves two product surfaces:
 *
 *   • Landing  — `planchie.com`      (public marketing pages)
 *   • App      — `app.planchie.com`  (authenticated product + `/auth`)
 *
 * In local development both surfaces are served from a single origin
 * (`http://localhost:3000`) and the split is simulated by path:
 *   • `/`            → landing
 *   • `/discover`, `/plans/...`, `/auth`, ... → app
 *
 * Nothing in the codebase should hardcode a hostname. Everything reads from
 * here, which in turn reads from environment variables. See
 * `docs/deployment/domains-and-routing.md`.
 *
 * IMPORTANT: only `NEXT_PUBLIC_*` values are available in the browser. The
 * server-only values are used by middleware and server components.
 */

/** The two product surfaces this app can render. */
export type Surface = "landing" | "app";

function stripTrailingSlash(url: string): string {
  return url.endsWith("/") ? url.slice(0, -1) : url;
}

/**
 * Public origins. These are safe to expose to the browser and are used to
 * build cross-surface links (e.g. landing → app "ورود" button).
 *
 * Defaults keep local development working with zero configuration: both
 * surfaces resolve to the same local origin.
 */
export const PUBLIC_ORIGINS = {
  landing: stripTrailingSlash(process.env.NEXT_PUBLIC_LANDING_ORIGIN ?? "http://localhost:3000"),
  app: stripTrailingSlash(process.env.NEXT_PUBLIC_APP_ORIGIN ?? "http://localhost:3000"),
} as const;

/**
 * Server-only hostnames used by middleware to decide which surface a request
 * belongs to. When unset (local dev), host-based routing is disabled and the
 * app falls back to path-based routing on a single origin.
 */
export const SERVER_HOSTS = {
  landing: process.env.LANDING_HOST ?? "",
  app: process.env.APP_HOST ?? "",
} as const;

/** True when host-based routing is configured (i.e. production-like). */
export function hasHostRouting(): boolean {
  return SERVER_HOSTS.landing !== "" && SERVER_HOSTS.app !== "";
}

/** Normalize a Host header value: lowercase, strip port, strip trailing dot. */
export function normalizeHost(host: string | null | undefined): string {
  if (!host) return "";
  let h = host.trim().toLowerCase();
  // Strip an IPv6 bracket form's port and any :port suffix.
  const colon = h.lastIndexOf(":");
  if (colon !== -1 && !h.includes("]")) {
    h = h.slice(0, colon);
  }
  if (h.endsWith(".")) h = h.slice(0, -1);
  return h;
}

/**
 * Decide which surface a request host belongs to.
 *
 * - If host routing is configured, match against the configured hosts.
 * - Otherwise (local dev) everything is the "app" surface; the landing is
 *   served at `/` on the same origin and the middleware rewrites it.
 */
export function surfaceForHost(host: string | null | undefined): Surface {
  if (!hasHostRouting()) return "app";
  const h = normalizeHost(host);
  if (h === normalizeHost(SERVER_HOSTS.landing)) return "landing";
  if (h === normalizeHost(SERVER_HOSTS.app)) return "app";
  // Unknown host: treat as app so the product still works; the landing is
  // reachable at `/` on the app origin too.
  return "app";
}

/** Absolute URL for a path on the landing surface. */
export function landingUrl(path = "/"): string {
  return `${PUBLIC_ORIGINS.landing}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Absolute URL for a path on the app surface. */
export function appUrl(path = "/"): string {
  return `${PUBLIC_ORIGINS.app}${path.startsWith("/") ? path : `/${path}`}`;
}

/** The app's auth entry point (absolute). */
export function authUrl(next?: string): string {
  const base = appUrl("/auth");
  if (!next) return base;
  return `${base}?next=${encodeURIComponent(next)}`;
}
