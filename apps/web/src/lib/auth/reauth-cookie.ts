import { cookies } from "next/headers";
import { REAUTH_TTL_MS } from "@planchie/core";

/**
 * ST08 — fresh-auth proof cookie for sensitive account actions.
 *
 * HttpOnly, SameSite=Lax, Secure in production, short-lived (10 minutes).
 * The value is an HMAC-signed token bound to the user id; it is never read by
 * client script and never stored in localStorage.
 */

export const REAUTH_COOKIE = "planchie_reauth";

export async function setReauthCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(REAUTH_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: Math.floor(REAUTH_TTL_MS / 1000),
  });
}

export async function readReauthCookie(): Promise<string | null> {
  const store = await cookies();
  return store.get(REAUTH_COOKIE)?.value ?? null;
}

export async function clearReauthCookie(): Promise<void> {
  const store = await cookies();
  store.delete(REAUTH_COOKIE);
}
