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

## Production-path completion (2026-12-22)

The first pass was dev-store-only: in production every notification read/write
returned empty and preferences were never persisted. Closed:

- **`packages/core/src/notification/notification.usecase.ts`** — every exported
  function now branches on `isDevNoDbMode()` and has a real Drizzle/Postgres
  path: `createNotification` (insert `onConflictDoNothing` on `(userId,
  dedupeKey)` → re-select existing; delivery rows upserted on `(notificationId,
  channel)`; `in_app` = `sent`, external channels gated by
  `externalChannelSuppression` → `skipped`/`pending`), `listMyNotifications`,
  `countMyUnread`, `markNotificationRead` (owner-scoped update, foreign → null),
  `markAllMyNotificationsRead`, `getMyNotification`, `listMyDeliveries`,
  `getMyNotificationPreference` (defaults when no row), and
  `updateMyNotificationPreference` (insert + `onConflictDoUpdate` on `userId`).
  A `isUuid` guard turns a non-uuid id into a clean miss instead of a Postgres
  22P02. `notification_delivery.attempts` is `text` in the schema → written as
  `"1"`/`"0"`, read back with `Number(...)`.
- **`packages/core/src/notification/delivery-adapter.ts`** — channel adapter
  boundary mirroring the OTP sms/email adapters: dev no-op, production
  fail-closed `NullNotificationAdapter` (never a fake `sent`).
- **`packages/core/src/notification/delivery.usecase.ts`** —
  `processPendingDeliveries(limit)` drains `pending` external-channel rows,
  re-reads the user's preference at send time (a preference changed after
  queueing is honoured → `skipped`), records a sanitized error code (never the
  destination or provider body), and is idempotent (a row is only processed
  while `pending`; a successful send flips it to `sent` with `sentAt`).
- **`apps/web/src/app/api/internal/cron/notifications/route.ts`** — `POST`
  guarded by a `CRON_SECRET` bearer token (timing-safe compare; 503 when the
  secret is unset, 401 when wrong), `no-store`.
- **`apps/web/src/app/api/notifications/preferences/route.ts`** — rewritten:
  `Cache-Control: private, no-store` on every response, `AppError` → its HTTP
  status, `ZodError` → 400 `INVALID`, unexpected → 500 `INTERNAL` + logger
  (previously every failure was swallowed as 400).
- **`apps/web/src/app/api/notifications/route.ts`** and
  **`apps/web/src/app/api/notifications/[id]/route.ts`** — `private, no-store`.

## Verification

- `npx vitest run packages/core/src/notification` → **4 files, 46 tests passed**
  (policy 14, category 4, usecase 25, delivery worker 3).
- `npx vitest run` → **152 files, 1541 tests passed** (38 skipped).
- `npx tsc -b` → clean; `tsc -p apps/web` → clean.
- `node scripts/audit-security.mjs` → passed.
- `node scripts/audit-ui-text.mjs` → 462 (down from 466), zero hits in changed
  files.
- Browser proof (denied push permission path) and independent review remain
  pending.

## Re-review fixes (2026-12-22, second pass)

Independent review FAIL gaps closed:

- **Duplicate delivery re-queue** — a repeated `createNotification` with the
  same `dedupeKey` (e.g. a re-run scheduler tick) used to overwrite an already
  `sent`/`failed`/`skipped` delivery row back to `pending`. Now
  `devUpsertDelivery` returns the existing row unchanged and the prod path uses
  `onConflictDoNothing` on `(notificationId, channel)`. New test in
  `delivery.usecase.test.ts`: «a duplicate createNotification does not re-queue
  an already-sent delivery».
- **Reminder scheduler had no production caller** — new
  `packages/core/src/notification/reminders.usecase.ts` `runDueReminders(now)`
  (dev + DB path) loads plans whose reminder window is live, collects the host
  and confirmed participants, and hands each due reminder to
  `createNotification` (idempotent on `dedupeKey`). Wired into
  `apps/web/src/app/api/internal/cron/notifications/route.ts`: one tick runs
  `runDueReminders()` then `processPendingDeliveries()`. New
  `reminders.usecase.test.ts` (4 tests: 24h slot for host + confirmed
  participant, idempotent second tick, cancelled membership / draft plan
  skipped, at-start slot fires).
- **No real provider** — accepted by design (non-negotiable #14: no critical
  dependency on an external API). Production stays fail-closed
  (`NullNotificationAdapter` → `failed/provider_unconfigured`), never a fake
  `sent`.

Verification: `npx vitest run packages/core/src/notification` → 5 files, 51
tests passed; full suite 153 files / 1547 tests passed.
