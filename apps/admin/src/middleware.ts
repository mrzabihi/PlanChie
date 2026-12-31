import { NextResponse, type NextRequest } from "next/server";
import { buildAdminCsp, createNonce } from "./lib/admin/csp";

/**
 * Edge-safe admin auth gate. This middleware never imports `@planchie/core`
 * (it would pull Postgres into the edge runtime) — it only checks cookie
 * presence for fast routing. The real session validation + authorization
 * happens in the server components and route handlers (Node runtime).
 */

const SESSION_COOKIE =
  process.env.NODE_ENV === "production"
    ? "__Host-planchie_admin_session"
    : "planchie_admin_session";

/**
 * Every panel route lives under one of these prefixes. The `(panel)` route
 * group does not appear in the URL, so the protected paths are the real module
 * paths. `/setup` is protected too (it needs a session to change the password).
 */
const PROTECTED_PREFIXES = [
  "/dashboard",
  "/users",
  "/plans",
  "/groups",
  "/invitations",
  "/calendar",
  "/passports",
  "/reputation",
  "/operations",
  "/tickets",
  "/staff",
  "/roles",
  "/settings",
  "/integrations",
  "/maps",
  "/surprise-wheel",
  "/faq",
  "/analytics",
  "/approvals",
  "/audit",
  "/finance",
  "/setup",
];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const hasSession = req.cookies.has(SESSION_COOKIE);

  // P0-1 — per-request nonce + CSP for the admin panel.
  const nonce = createNonce();
  const csp = buildAdminCsp(nonce, process.env.NODE_ENV !== "production");
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", csp);
  const pass = () => {
    const res = NextResponse.next({ request: { headers: requestHeaders } });
    res.headers.set("Content-Security-Policy", csp);
    return res;
  };

  const isProtected = PROTECTED_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );

  if (isProtected && !hasSession) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  // NOTE: we deliberately do NOT redirect /login → /dashboard on cookie
  // presence alone. A stale cookie (e.g. after a server restart reset the
  // in-memory session store) would then loop forever: middleware sends
  // /login → /dashboard, the panel layout finds no valid session and sends
  // /dashboard → /login. The login page itself redirects a *valid* session
  // server-side, so the cookie-presence shortcut is unnecessary and unsafe.

  return pass();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
