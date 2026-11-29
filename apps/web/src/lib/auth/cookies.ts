import { cookies } from "next/headers";

/**
 * Session cookie helpers. ADR-0003.
 * HttpOnly, Secure (in prod), SameSite=Lax, path=/.
 */

export const SESSION_COOKIE = "planchie_session";

const MAX_AGE = 30 * 24 * 60 * 60; // 30 days

export async function setSessionCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function readSessionToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(SESSION_COOKIE)?.value ?? null;
}
