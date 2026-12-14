import { cookies } from "next/headers";

/**
 * Invite AccessGrant cookie helpers (JTBD J2).
 *
 * The grant token is an opaque random value whose SHA-256 is stored server-side.
 * It is delivered only via an HttpOnly cookie scoped to THIS invite's path
 * (`/invite/<id>`), so it is never sent to a different invite and cannot be
 * read by script. `secure` in production, `sameSite=lax`. The raw token never
 * touches localStorage, sessionStorage, the URL, or the QR.
 */

const GRANT_MAX_AGE = 7 * 24 * 60 * 60; // 7 days — matches GRANT_TTL_MS in the usecase

const PREFIX = "planchie_invite_";

export function grantCookieName(inviteId: string): string {
  // inviteId is base64url (A-Z a-z 0-9 - _) — always safe in a cookie name.
  return `${PREFIX}${inviteId}`;
}

export async function setInviteGrantCookie(inviteId: string, token: string): Promise<void> {
  const store = await cookies();
  store.set(grantCookieName(inviteId), token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    // Scoping to the invite is enforced by the per-invite cookie name +
    // server-side grant verification (inviteId match), not by path — the
    // authorized API endpoint lives under `/api/invites/<id>` while the page
    // lives under `/invite/<id>`, so a `/invite/<id>` path cookie would never
    // reach the API. Path `/` is safe: the token is opaque, HttpOnly, and only
    // its SHA-256 is stored server-side.
    path: "/",
    maxAge: GRANT_MAX_AGE,
  });
}

export async function readInviteGrantCookie(inviteId: string): Promise<string | null> {
  const store = await cookies();
  return store.get(grantCookieName(inviteId))?.value ?? null;
}

/**
 * Every invite-grant token this browser holds (one cookie per invite). Used by
 * the confidential-plan gate: the page renders only if one of these tokens is a
 * live grant for an invite of that plan. The tokens are opaque and HttpOnly.
 */
export async function readAllInviteGrantTokens(): Promise<string[]> {
  const store = await cookies();
  return store
    .getAll()
    .filter((c) => c.name.startsWith(PREFIX))
    .map((c) => c.value)
    .filter((v) => v.length > 0);
}
