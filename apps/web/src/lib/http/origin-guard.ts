/**
 * CSRF / cross-origin guard for state-changing web API requests.
 *
 * Mirrors the admin app's `origin-guard.ts` (SEC-H6 / S04). The public session
 * cookie is `SameSite=Lax`, which already blocks most cross-site POSTs, but
 * defence-in-depth requires an explicit Origin check on every mutating request.
 *
 * Rule (OWASP "verify origin if present"):
 *   - If `Origin` is present, its host MUST equal the request host.
 *   - Else if `Referer` is present, its host MUST equal the request host.
 *   - If BOTH are absent, the request is a non-browser client (curl, node
 *     fetch, server-to-server — e.g. the admin bridge). Such a client cannot
 *     mount a CSRF attack, because CSRF relies on the browser attaching the
 *     victim's cookie automatically, so it is allowed. A browser cross-origin
 *     POST always sends `Origin`.
 *
 * Returns `null` when allowed, or a 403 response body to return immediately.
 */

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export interface OriginGuardResult {
  ok: boolean;
  status?: number;
  body?: { code: string; message_fa: string };
}

function hostOf(value: string | null): string | null {
  if (!value) return null;
  try {
    return new URL(value).host.toLowerCase();
  } catch {
    return null;
  }
}

export function checkOrigin(
  method: string,
  requestUrl: string,
  headers: { get(name: string): string | null },
): OriginGuardResult {
  if (!MUTATING.has(method.toUpperCase())) return { ok: true };

  const requestHost = hostOf(requestUrl);
  const originHost = hostOf(headers.get("origin"));
  const refererHost = hostOf(headers.get("referer"));

  // No browser-supplied origin info → non-browser client → not a CSRF vector.
  if (originHost === null && refererHost === null) return { ok: true };

  const candidate = originHost ?? refererHost;
  if (!requestHost || candidate !== requestHost) {
    return {
      ok: false,
      status: 403,
      body: { code: "CSRF", message_fa: "درخواست از مبدأ نامعتبر رد شد" },
    };
  }
  return { ok: true };
}
