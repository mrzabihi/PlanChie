# ST03 — اعلان‌های مفید را نگه دارم

| | |
|---|---|
| **نقش** | عضو |
| **هدف** | اعلان‌های مفید را نگه دارم |
| **وقتی** | مجوز پوش مرورگر رد شده |
| **آنگاه** | وضعیت واقعی کانال‌ها، ساعات سکوت و روش رفع مجوز دیده شود؛ انتخاب‌ها در دستگاه دیگر پایدار و ارسال تکراری مهار شود |
| **بررسی‌ها** | `ui`, `api` |

## What was built

- **`packages/core/src/notification/policy.ts`** — pure delivery policy:
  - `categoryGroupForKind` maps notification kinds to `invite` / `schedule` /
    `marketing` / `other`; `isKindAllowedByPreference` respects each category
    toggle independently.
  - Quiet hours: `isValidQuietTime` / `parseQuietTime` (HH:MM), `localMinutesOfDay`
    in `Asia/Tehran`, `isInQuietHours` (handles a window that wraps past
    midnight, fails open on an invalid or zero-length window), and
    `isUrgentKind` so urgent kinds bypass quiet hours.
  - `externalChannelSuppression` returns `category_disabled` / `quiet_hours` /
    `channel_disabled` — a muted category is suppressed before the channel is
    checked.
- **`packages/core/src/notification/notification.usecase.ts`** — preference-gated
  delivery: an external channel is skipped when its toggle is off, a muted
  category is skipped on every external channel, marketing is off by default,
  and a duplicate `createNotification` on `(userId, dedupeKey)` adds neither a
  second notification nor a second delivery row.
- **`packages/core/src/notification/dev-store.ts`** — persisted preferences
  (cross-device reads) and the dedupe index.
- **`packages/db/src/schema/notification.ts`** +
  **`packages/db/migrations/0040_notification_preferences_st03.sql`** — the
  preference columns and delivery table.
- **`apps/web/src/app/api/notifications/preferences/route.ts`** — `GET` / `PATCH`
  for the signed-in owner; invalid quiet-hours time → 400.
- **`apps/web/src/app/(product)/settings/notification-channels.tsx`** — real
  channel status: in-app always on; push/email/sms toggles; the browser's real
  `Notification.permission` shown as granted / denied / default / unsupported
  with a concrete fix path; separate invite / schedule / marketing switches;
  quiet-hours switch with start/end times; `role="switch"` + `aria-label` on
  every toggle.

## Tests

- `packages/core/src/notification/policy.test.ts` — **14 tests** (quiet-hours
  parsing, category groups, wrap-midnight window, Tehran local minutes,
  suppression reasons, urgent bypass).
- `packages/core/src/notification/notification.usecase.test.ts` — **25 tests**
  (idempotent dedupe, owner-scoped reads, read state, preference defaults and
  partial updates, cross-device persistence, preference-gated delivery,
  scheduler slots and idempotent re-run).

## Verification

- `npx vitest run packages/core/src/notification/policy.test.ts packages/core/src/notification/notification.usecase.test.ts`
  → **39 tests passed**.
- `npx tsc -b` → clean.
- Browser proof (denied push permission path) and independent review remain
  pending.
