import { NextResponse } from "next/server";

/**
 * CSRF / cross-origin guard for state-changing admin requests (SEC-H6 / S04).
 *
 * The admin session cookie is `SameSite=Lax`, which already blocks most
 * cross-site POSTs, but defence-in-depth requires an explicit Origin check on
 * every mutating request.
 *
 * Rule (OWASP "verify origin if present"):
 *   - If `Origin` is present, its host MUST equal the request host.
 *   - Else if `Referer` is present, its host MUST equal the request host.
 *   - If BOTH are absent, the request is a non-browser client (curl, node
 *     fetch, server-to-server). Such a client cannot mount a CSRF attack —
 *     CSRF relies on the browser attaching the victim's cookie automatically —
 *     so it is allowed. A browser cross-origin POST always sends `Origin`.
 *
 * Returns `null` when allowed, or a 403 `NextResponse` to return immediately.
 */

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function hostOf(value: string | null): string | null {
  if (!value) return null;
  try {
    return new URL(value).host.toLowerCase();
  } catch {
    return null;
  }
}

export function guardOrigin(req: Request): NextResponse | null {
  if (!MUTATING.has(req.method.toUpperCase())) return null;

  const requestHost = hostOf(req.url);
  const originHost = hostOf(req.headers.get("origin"));
  const refererHost = hostOf(req.headers.get("referer"));

  // No browser-supplied origin info → non-browser client → not a CSRF vector.
  if (originHost === null && refererHost === null) return null;

  const candidate = originHost ?? refererHost;
  if (!requestHost || candidate !== requestHost) {
    return NextResponse.json(
      { code: "CSRF", message_fa: "درخواست از مبدأ نامعتبر رد شد" },
      { status: 403 },
    );
  }
  return null;
}
