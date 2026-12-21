# ST04 — نشست مشکوک را خارج کنم

| | |
|---|---|
| **نقش** | عضو |
| **هدف** | نشست مشکوک را خارج کنم |
| **وقتی** | دو نشست معتبر دارم |
| **آنگاه** | نشست فعلی مشخص بماند؛ درخواست و refresh نشست دوم طبق سیاست ابطال رد شود و دستگاه اول فعال بماند |
| **بررسی‌ها** | `security`, `api` |

## What was built

- **`packages/core/src/auth/session.usecase.ts`** — session list and
  owner-scoped revoke:
  - `listSessions(userId)` returns the caller's sessions with `current` marked.
  - `revokeSession(userId, sessionId)` invalidates only a session owned by the
    caller; a foreign or unknown id returns `false` (the route maps it to 404,
    never 403, so session ids do not leak).
  - Revoking the current session through this path is refused — the current
    device stays signed in.
  - A revoked session is rejected on both the request path and the refresh
    path, while the first session stays valid.
- **`packages/core/src/auth/dev-store.ts`** — session records with revocation
  state, cleared by the dev reset helper.
- **`apps/web/src/app/api/sessions/route.ts`** — `GET` the caller's sessions
  (401 when unauthenticated).
- **`apps/web/src/app/api/sessions/[id]/route.ts`** — `DELETE` revoke; 401
  unauthenticated, 404 for a foreign/unknown id.
- **`apps/web/src/app/(product)/settings/sessions-panel.tsx`** — lists sessions,
  labels the current one «این دستگاه (نشست فعلی)» with a tag and no revoke
  button, and offers «لغو نشست» for the others with busy/error states.
- **`apps/web/src/app/(product)/settings/settings-client.tsx`** — mounts the
  panel in the security section.

## Tests

- `packages/core/src/auth/session.test.ts` — **5 tests**: lists both sessions
  and marks the current one; revoking the second invalidates it and keeps the
  first alive; refuses to revoke the current session through this path; cannot
  revoke another user's session (owner-scoped); returns false for an unknown
  session id.

## Verification

- `npx vitest run packages/core/src/auth/session.test.ts` → **5 tests passed**.
- `npx tsc -b` → clean.
- Live probe on `:3000` (recorded in the progress note): 2 sessions listed
  (1 current), revoke other → 200, revoked session → 401, first session → 200.
- Independent review remains pending.
