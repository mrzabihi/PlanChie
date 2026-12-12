import { timingSafeEqual } from "node:crypto";

/**
 * Service-token guard for the internal admin bridge.
 *
 * `apps/admin` (port 3001) is a separate process from `apps/web` (port 3000),
 * so it cannot read the in-memory dev stores directly. Instead it calls these
 * `/api/internal/admin/*` endpoints with a shared secret. This keeps the web
 * process the single source of truth (no duplicated data, no second store).
 *
 * The token is read ONLY from `ADMIN_SERVICE_TOKEN` (server env, never bundled
 * to a browser). When it is unset the bridge is disabled and every call gets a
 * 503 — the admin UI then shows an honest «پل داده پیکربندی نشده» state rather
 * than fabricated numbers.
 *
 * Comparison is timing-safe to avoid leaking the token length/prefix.
 */
export function isInternalAdminAuthorized(req: Request): boolean {
  const expected = process.env.ADMIN_SERVICE_TOKEN;
  if (!expected || expected.length < 16) return false;

  const header = req.headers.get("authorization") ?? "";
  const prefix = "Bearer ";
  if (!header.startsWith(prefix)) return false;
  const provided = header.slice(prefix.length);
  if (provided.length !== expected.length) return false;

  try {
    return timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
  } catch {
    return false;
  }
}

/** True when the bridge is configured at all (used to render the honest empty state). */
export function isInternalAdminBridgeEnabled(): boolean {
  const token = process.env.ADMIN_SERVICE_TOKEN;
  return Boolean(token && token.length >= 16);
}

/** Standard 503 body when the bridge is not configured. */
export function bridgeDisabledResponse(): Response {
  return Response.json(
    {
      code: "BRIDGE_DISABLED",
      message_fa: "پل دادهٔ پنل ادمین پیکربندی نشده است (ADMIN_SERVICE_TOKEN).",
    },
    { status: 503 },
  );
}

/** Standard 401 body when the token is missing or wrong. */
export function unauthorizedResponse(): Response {
  return Response.json(
    { code: "UNAUTHORIZED", message_fa: "توکن سرویس معتبر نیست." },
    { status: 401 },
  );
}
