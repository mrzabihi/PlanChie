/**
 * Safe post-login redirect validation.
 *
 * The `next` query parameter is attacker-controllable. We must never turn it
 * into an open redirect. Rules:
 *
 *   • Only same-origin, absolute-path targets are allowed ("/plans/abc").
 *   • Protocol-relative ("//evil.com"), absolute ("https://evil.com"), and
 *     backslash tricks ("/\\evil.com") are rejected.
 *   • Control characters and whitespace are rejected.
 *   • The path must not point back at the auth flow (avoid loops).
 *
 * On any failure we fall back to a safe default (the app home).
 *
 * This module is pure and framework-free so it can be unit-tested directly.
 */

export const DEFAULT_AFTER_LOGIN = "/home";

/** Paths that must never be a post-login destination (would loop). */
const AUTH_PREFIXES = ["/auth", "/api/auth"];

export function safeNextPath(
  raw: string | null | undefined,
  fallback: string = DEFAULT_AFTER_LOGIN,
): string {
  if (!raw) return fallback;

  // Reject control chars / whitespace outright.
  // eslint-disable-next-line no-control-regex -- intentionally matching control chars
  if (/[\u0000-\u001f\u007f\s]/.test(raw)) return fallback;

  // Must be an absolute path.
  if (!raw.startsWith("/")) return fallback;

  // Reject protocol-relative and backslash tricks.
  if (raw.startsWith("//") || raw.startsWith("/\\")) return fallback;

  // Reject any scheme smuggled in (e.g. "/javascript:...").
  if (/^\/[a-z][a-z0-9+.-]*:/i.test(raw)) return fallback;

  // Normalize a trailing "?" or "#" only.
  const path = raw.split("#")[0] ?? raw;

  // Do not bounce back into the auth flow.
  for (const prefix of AUTH_PREFIXES) {
    if (path === prefix || path.startsWith(`${prefix}/`) || path.startsWith(`${prefix}?`)) {
      return fallback;
    }
  }

  return path;
}

/**
 * Build a login URL that preserves a validated destination.
 * Returns a relative path (safe to use with next/link or router.push).
 */
export function loginHref(next?: string): string {
  const safe = next ? safeNextPath(next, "") : "";
  if (!safe) return "/auth";
  return `/auth?next=${encodeURIComponent(safe)}`;
}
