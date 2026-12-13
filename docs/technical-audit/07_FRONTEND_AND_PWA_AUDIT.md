# 07 — Frontend & PWA Audit

> Frontend architecture, responsiveness, RTL, accessibility, caching, PWA security.

## 1. Architecture

- Next.js App Router, React 19, server components by default; client components only where
  interaction requires it.
- 49 pages, 70 API routes. Shared UI in `apps/web/src/components/**`.
- Styling: global CSS + per-surface CSS; design tokens in `globals.css`; no Tailwind.
- RTL: `dir="rtl"` at root; Persian-first copy; `audit:ui-text` enforces punctuation rules.

## 2. Strengths

1. **Server-first data** — pages fetch on the server; client components are small and focused.
2. **Design system discipline** — brandbook palette, Dana + Vazirmatn, protected logo/Chiyo.
3. **PWA** — build-id-keyed cache, network-first HTML, `/_next/static/*` cache-first, **API and
   auth never cached** (`sw.js:77`).
4. **Accessibility** — semantic HTML, focus states, reduced-motion aware, 200% zoom verified.
5. **Open-redirect protection** — `safeNextPath` rejects absolute/protocol-relative targets.

## 3. Findings

| ID | Finding | Severity | Evidence |
|---|---|---|---|
| FE-1 | **No CSP** — no `Content-Security-Policy` header; XSS defense relies on React escaping only. | MEDIUM | `next.config.ts` headers |
| FE-2 | **No `frame-ancestors`/`X-Frame-Options`** — clickjacking possible. | LOW | headers |
| FE-3 | **Service-worker cache policy untested** — no regression test asserts `/api/` is never cached. | LOW | `sw.js` |
| FE-4 | **Client bundle risk** — importing the `@planchie/core` barrel from a client component pulls `node:crypto`/`postgres`. Mitigated by subpath exports but not enforced. | MEDIUM | memory: core-client-bundle-split |
| FE-5 | **No automated a11y test** (axe) in CI. | LOW | — |
| FE-6 | **No bundle-size budget** in CI. | LOW | — |

## 4. Recommendations

1. **FE-1** — add a CSP (nonce-based for admin; strict for web) in `next.config.ts` headers.
2. **FE-2** — add `frame-ancestors 'none'` (admin) / `'self'` (web).
3. **FE-3** — add a unit test that parses `sw.js` and asserts the `/api/` early-return.
4. **FE-4** — add a lint/test that fails if a `"use client"` module imports the core barrel.
5. **FE-5/6** — add axe + a bundle-size check to CI.

## 5. What must not regress

- API/auth never cached by the SW.
- Server-first rendering.
- RTL + Persian punctuation (`audit:ui-text`).
- Protected logo/Chiyo.
