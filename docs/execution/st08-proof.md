# ST08 — داده‌ها و خروج از حساب را مدیریت کنم

| | |
|---|---|
| **نقش** | عضو |
| **هدف** | داده‌ها و خروج از حساب را مدیریت کنم |
| **وقتی** | خروج، دریافت داده یا درخواست حذف را انتخاب می‌کنم |
| **آنگاه** | سه عمل مستقل، اثر و پیش‌نیاز شفاف، احراز تازه برای عمل حساس، لغو امن و عدم حذف ناخواسته وجود داشته باشد |
| **بررسی‌ها** | `ui`, `security` |

## What was built

- **`packages/core/src/auth/reauth.usecase.ts`** — fresh-auth proof:
  `REAUTH_TTL_MS = 10 minutes`, `issueReauthToken(userId, now)` (HMAC-signed,
  user-bound), `verifyReauthToken(token, userId, now)` (rejects expired, wrong
  user, tampered or malformed tokens).
- **`apps/web/src/lib/auth/reauth-cookie.ts`** — `planchie_reauth` cookie:
  HttpOnly, SameSite=Lax, Secure in production, 10-minute max-age; never read
  by client script.
- **`apps/web/src/app/api/account/reauth/route.ts`** — `POST` verifies a
  one-time code belonging to the signed-in account and sets the proof cookie;
  401 unauthenticated, 403 on a wrong code.
- **`apps/web/src/app/api/account/export/route.ts`** — `GET` returns the
  caller's own data as a JSON download; 401 unauthenticated, **403 without a
  valid fresh-auth proof**.
- **`apps/web/src/app/api/account/route.ts`** — `DELETE` requires the
  fresh-auth proof (403 otherwise) and deletes only the caller's account; the
  session and reauth cookies are cleared on the response.
- **`apps/web/src/lib/account/export-payload.ts`** — builds the export payload
  from the caller's own readable data with ISO dates; never includes the
  encrypted national-id ciphertext or session tokens/hashes; tolerates a
  missing profile.
- **`apps/web/src/app/(product)/settings/data-actions.tsx`** — three
  independent actions (logout / download data / request deletion) with explicit
  effect + prerequisite copy; export and delete open a reauth dialog; delete
  needs reauth **and** a final confirm (`role="alertdialog"`), with cancel at
  every step.
- **`apps/web/src/app/(product)/settings/settings-client.tsx`** and
  **`apps/web/src/app/(product)/profile/page.tsx`** — mount the data actions.

## Tests

- `packages/core/src/auth/reauth.test.ts` — **4 tests**: accepts a token issued
  for the same user before expiry; rejects an expired token; rejects a token
  issued for another user; rejects a tampered signature or malformed token.
- `apps/web/src/lib/account/export-payload.test.ts` — **4 tests**: includes the
  caller's own readable data with ISO dates; never includes the encrypted
  national-id ciphertext; never includes session tokens or hashes; handles a
  missing profile without throwing.

## Verification

- `npx vitest run packages/core/src/auth/reauth.test.ts apps/web/src/lib/account/export-payload.test.ts`
  → **8 tests passed**.
- `npx tsc -b` → clean.
- Browser proof (three actions, reauth dialog, cancel paths) and independent
  review remain pending.
