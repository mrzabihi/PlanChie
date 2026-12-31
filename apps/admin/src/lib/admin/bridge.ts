/**
 * Admin → platform data bridge.
 *
 * `apps/admin` (3001) is a separate process from `apps/web` (3000). The real
 * data (users, plans, groups, invites, passports, ratings) lives in the web
 * process's stores/DB. This client calls the web app's `/api/internal/admin/*`
 * endpoints with a shared service token, so the web process stays the single
 * source of truth — the admin app never keeps a second copy.
 *
 * Server-only: the token is read from `ADMIN_SERVICE_TOKEN` and must never be
 * imported into a client component.
 */

const PLATFORM_BASE = process.env.PLATFORM_INTERNAL_BASE ?? "http://localhost:3000";

export type BridgeResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      reason: "disabled" | "unauthorized" | "unreachable" | "error";
      message_fa: string;
      /** Upstream HTTP status when the platform answered with a non-ok code. */
      upstreamStatus?: number;
    };

function token(): string | null {
  const t = process.env.ADMIN_SERVICE_TOKEN;
  return t && t.length >= 16 ? t : null;
}

/** True when the bridge is configured (token present). */
export function isBridgeConfigured(): boolean {
  return token() !== null;
}

/**
 * Fetch a bridge endpoint. Never throws — returns a typed failure so the UI can
 * render an honest state instead of crashing.
 */
export async function bridgeGet<T>(path: string): Promise<BridgeResult<T>> {
  const t = token();
  if (!t) {
    return {
      ok: false,
      reason: "disabled",
      message_fa: "پل دادهٔ پنل ادمین پیکربندی نشده است (ADMIN_SERVICE_TOKEN)",
    };
  }

  let res: Response;
  try {
    res = await fetch(`${PLATFORM_BASE}${path}`, {
      headers: { authorization: `Bearer ${t}` },
      cache: "no-store",
    });
  } catch {
    return {
      ok: false,
      reason: "unreachable",
      message_fa: "سرور اصلی پلتفرم در دسترس نیست",
    };
  }

  if (res.status === 401) {
    return { ok: false, reason: "unauthorized", message_fa: "توکن سرویس معتبر نیست" };
  }
  if (res.status === 503) {
    return {
      ok: false,
      reason: "disabled",
      message_fa: "پل دادهٔ پنل ادمین پیکربندی نشده است",
    };
  }
  if (!res.ok) {
    return { ok: false, reason: "error", message_fa: `خطای سرور (${res.status})` };
  }

  try {
    const data = (await res.json()) as T;
    return { ok: true, data };
  } catch {
    return { ok: false, reason: "error", message_fa: "پاسخ سرور قابل خواندن نبود" };
  }
}

/**
 * POST to a bridge endpoint. Never throws — returns a typed failure. The body
 * is JSON; the service token is attached exactly as in `bridgeGet`.
 */
export async function bridgePost<T>(path: string, body: unknown): Promise<BridgeResult<T>> {
  const t = token();
  if (!t) {
    return {
      ok: false,
      reason: "disabled",
      message_fa: "پل دادهٔ پنل ادمین پیکربندی نشده است (ADMIN_SERVICE_TOKEN)",
    };
  }

  let res: Response;
  try {
    res = await fetch(`${PLATFORM_BASE}${path}`, {
      method: "POST",
      headers: { authorization: `Bearer ${t}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    return { ok: false, reason: "unreachable", message_fa: "سرور اصلی پلتفرم در دسترس نیست" };
  }

  if (res.status === 401) {
    return { ok: false, reason: "unauthorized", message_fa: "توکن سرویس معتبر نیست" };
  }
  if (res.status === 503) {
    return { ok: false, reason: "disabled", message_fa: "پل دادهٔ پنل ادمین پیکربندی نشده است" };
  }
  if (!res.ok) {
    // Surface the platform's Persian message when present.
    const data = (await res.json().catch(() => ({}))) as { message_fa?: string };
    return {
      ok: false,
      reason: "error",
      message_fa: data.message_fa ?? `خطای سرور (${res.status})`,
      upstreamStatus: res.status,
    };
  }

  try {
    const data = (await res.json()) as T;
    return { ok: true, data };
  } catch {
    return { ok: false, reason: "error", message_fa: "پاسخ سرور قابل خواندن نبود" };
  }
}
