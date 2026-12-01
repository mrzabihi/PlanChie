# Domains & Routing — Landing vs App

PlanChie is **one Next.js application** that serves two distinct product
surfaces. They share code, the design system, fonts, theme and service worker,
but they are separated by **routes, layout and product role**.

| Surface | Production origin | Role | Chrome |
|---|---|---|---|
| **Landing** | `https://planchie.com` | Public marketing / product story | Marketing header + footer |
| **App** | `https://app.planchie.com` | Authenticated product + auth | App header + bottom-nav |
| **Auth** | `https://app.planchie.com/auth` | Login / signup (OTP) | Minimal auth shell |

> There is **no** `auth.planchie.com`. Auth lives on the app origin at `/auth`.

## Route map

### Landing surface (`planchie.com`)
| Path | Page |
|---|---|
| `/` | Marketing landing (hero, worlds, how-it-works, featured plans, FAQ) |

Landing internal links (`#worlds`, `#how`, `#faq`) stay on the landing site.
Every link that enters the product (ورود، شروع، کشف، ساخت پلن، کارت پلن، گروه‌ها،
پروفایل) opens the **app origin in a new tab**.

### App surface (`app.planchie.com`)
| Path | Page | Auth |
|---|---|---|
| `/home` | App dashboard (post-login entry) | guest ok |
| `/discover` | Discovery / browse | guest ok |
| `/plans` | My plans | required |
| `/plans/new` | Create plan wizard | required |
| `/plans/[id]` | Plan detail (public preview; private plans gated) | guest ok (public only) |
| `/groups` | Groups | guest ok |
| `/profile` | Profile + interests | required |
| `/offline` | PWA offline fallback | — |
| `/auth` | Login / signup | — |

### API (`/api/*`)
Served on the app origin. Auth endpoints under `/api/auth/*`.

## How the split is implemented

### 1. Route groups (structure)
```
apps/web/src/app/
  layout.tsx            ← shared document shell (theme, fonts, SW)
  (marketing)/          ← landing surface
    layout.tsx          ← MarketingHeader + MarketingFooter
    page.tsx            ← "/"
  (product)/            ← app surface
    layout.tsx          ← AppHeader + BottomNav
    home/ discover/ plans/ groups/ profile/ offline/
  (auth)/               ← auth surface
    layout.tsx          ← minimal shell
    auth/               ← "/auth"
```

Route groups `(name)` do **not** appear in the URL. They exist only to give each
surface its own layout.

### 2. Centralized domain config (`src/lib/config/domains.ts`)
No hostname is hardcoded anywhere. Everything reads from env:

| Variable | Scope | Purpose |
|---|---|---|
| `NEXT_PUBLIC_LANDING_ORIGIN` | browser + server | Absolute landing URL for cross-surface links |
| `NEXT_PUBLIC_APP_ORIGIN` | browser + server | Absolute app URL for cross-surface links |
| `LANDING_HOST` | server only | Hostname that maps to the landing surface |
| `APP_HOST` | server only | Hostname that maps to the app surface |

Helpers: `landingUrl()`, `appUrl()`, `authUrl(next)`, `surfaceForHost()`,
`hasHostRouting()`, `normalizeHost()`.

### 3. Middleware (`src/middleware.ts`)
- **Host routing configured** (production): requests are classified by `Host`.
  - Landing host: app-only paths (`/home`, `/discover`, `/plans`, `/auth`, `/api`, …)
    are redirected to the app origin.
  - App host: `/` redirects to `/home`; landing-only paths redirect to the landing origin.
- **Host routing not configured** (local dev): single origin, no rewriting. The
  landing is at `/`, the app under its own paths. `pnpm dev` works with zero config.

### 4. Cross-surface links (`src/components/layout/app-link.tsx`)
`<AppLink path="/discover">` renders a real anchor:
```html
<a href="https://app.planchie.com/discover" target="_blank" rel="noopener noreferrer">
```
- Real anchor, **not** a JS popup (browsers may block popups).
- If a new tab is impossible (some PWA modes), the anchor still navigates normally.
- A small `↗` hint + screen-reader text tells sighted and assistive users it opens
  in a new tab, without disrupting mobile.

### 5. Safe post-login redirect (`src/lib/config/redirect.ts`)
`next` is attacker-controllable, so it is validated by `safeNextPath()`:
- Only same-origin absolute paths (`/plans/abc`).
- Rejects `//evil.com`, `https://evil.com`, `/\evil.com`, `/javascript:…`,
  control chars/whitespace, and auth-loop paths.
- Falls back to `/home` on any failure.

The auth page validates `next` **server-side** before rendering the form, and
redirects already-authenticated users straight to the destination.

## Local development

### Option A — single origin (default, zero config)
```bash
pnpm dev            # http://localhost:3000
```
- Landing: `http://localhost:3000/`
- App: `http://localhost:3000/home`, `/discover`, `/plans/...`, `/auth`
- Cross-surface links resolve to the same origin (still open in a new tab).

### Option B — simulate subdomains locally
Add to your hosts file (`C:\Windows\System32\drivers\etc\hosts` on Windows):
```
127.0.0.1 planchie.local
127.0.0.1 app.planchie.local
```
Then run with host routing enabled:
```bash
LANDING_HOST=planchie.local APP_HOST=app.planchie.local \
NEXT_PUBLIC_LANDING_ORIGIN=http://planchie.local:3000 \
NEXT_PUBLIC_APP_ORIGIN=http://app.planchie.local:3000 \
pnpm dev
```
- Landing: `http://planchie.local:3000/`
- App: `http://app.planchie.local:3000/home`
- Middleware now redirects between the two hosts exactly like production.

## Production deployment checklist

These are **outside the repo** and must be done at the hosting/DNS layer — the
code does not (and cannot) activate them by itself:

- [ ] DNS: `planchie.com` and `app.planchie.com` both point to the deployment.
- [ ] TLS certificates for both hostnames.
- [ ] Reverse proxy / platform routes both hostnames to the same Next.js app.
- [ ] Set `NEXT_PUBLIC_LANDING_ORIGIN=https://planchie.com`,
      `NEXT_PUBLIC_APP_ORIGIN=https://app.planchie.com`,
      `LANDING_HOST=planchie.com`, `APP_HOST=app.planchie.com`.
- [ ] Canonical URLs: landing pages canonical to `planchie.com`; app pages are
      `noindex` (see `robots.ts`).
- [ ] **Cookies:** the session cookie is scoped to the app host only. Do **not**
      widen it to `.planchie.com` unless cross-subdomain session is required.
      Keep `HttpOnly`, `Secure`, `SameSite=Lax` (or `Strict` for auth POSTs).
- [ ] **CORS:** if the landing ever calls the app API directly, allow only the
      exact app/landing origins — never `*` with credentials.
- [ ] **Auth callbacks:** OTP verify redirects stay on the app origin; `next`
      is validated by `safeNextPath()`.
- [ ] No auth tokens in URLs; session is cookie-based.

## Privacy & security notes

- **Private plans** never render their content on a public link — `/plans/[id]`
  shows a "private" notice for non-public visibility. Real enforcement is
  server-side against session + invite token (R2).
- **Invite tokens** are never placed in public cards, share metadata, or logs.
- **Sitemap** lists only landing pages; app/auth routes are `noindex`.
- **Open redirect** is prevented by `safeNextPath()` (unit-tested).

## Verification (what was actually checked)

- `pnpm typecheck` — clean.
- `pnpm lint` — clean.
- `pnpm test` — 29 passed (20 new: `redirect.test.ts`, `domains.test.ts`).
- `pnpm build` — **succeeds**; all 21 routes compile and prerender
  (`/`, `/auth`, `/home`, `/discover`, `/plans`, `/plans/[id]`, `/plans/new`,
  `/groups`, `/profile`, `/offline`, `/api/*`, `/robots.txt`, `/sitemap.xml`,
  `/manifest.webmanifest`), middleware bundles (34.3 kB).
- Dev-server smoke test — **not completed in this environment**: a stale
  Next.js process held a lock on `.next/trace` (process termination is blocked
  by the sandbox) and local HTTP probing to `localhost` is blocked here. The
  production build above is the authoritative render check; run `pnpm dev` on a
  clean machine to confirm interactive behaviour.

## Known limitations / follow-ups

- Dana (heading font) is not yet bundled; headings fall back to Vazirmatn until
  the licensed files are added.
- Real plan data, join/payment, and invite-token validation are R2 backend work;
  the UI here is the boundary, not a fake service.
- DNS / TLS / reverse-proxy configuration is a deployment task, not code.
