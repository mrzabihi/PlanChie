import { cookies } from "next/headers";

/**
 * Admin session cookie — independent from the public platform session
 * (owner requirement: separate cookie + session store). ADR for Phase 1.
 *
 * The `__Host-` prefix is used in production because it requires `Secure`,
 * `Path=/`, and no `Domain`, which hardens the admin cookie against
 * injection/subdomain confusion. In dev there is no TLS, so we fall back to the
 * plain name (the prefix would be rejected by the browser without `Secure`).
 */

export const ADMIN_SESSION_COOKIE =
  process.env.NODE_ENV === "production"
    ? "__Host-planchie_admin_session"
    : "planchie_admin_session";

// Matches the session's 12h absolute TTL in `@planchie/core/admin`.
const MAX_AGE = 12 * 60 * 60;

export async function setAdminSessionCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearAdminSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(ADMIN_SESSION_COOKIE);
}

export async function readAdminSessionToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(ADMIN_SESSION_COOKIE)?.value ?? null;
}
