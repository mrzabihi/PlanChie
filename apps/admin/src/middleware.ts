import { NextResponse, type NextRequest } from "next/server";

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

const PROTECTED_PREFIXES = ["/dashboard", "/setup"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const hasSession = req.cookies.has(SESSION_COOKIE);

  const isProtected = PROTECTED_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );

  if (isProtected && !hasSession) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  // Already signed in: don't show the login form again.
  if (pathname === "/login" && hasSession) {
    const url = req.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
