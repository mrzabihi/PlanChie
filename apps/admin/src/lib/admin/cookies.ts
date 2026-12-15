import { cookies } from "next/headers";
import { ADMIN_SESSION_TTL_MS } from "@planchie/core/admin";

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

// Derived from the session's absolute TTL (8h) so the cookie can never outlive
// the server-side session it points at. Previously hard-coded to 12h, which let
// a stale cookie linger 4h past the session's own expiry.
const MAX_AGE = Math.floor(ADMIN_SESSION_TTL_MS / 1000);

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
