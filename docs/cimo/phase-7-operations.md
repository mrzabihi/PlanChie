# CIMO فاز ۷ — پنل عملیات زنده (CD-07)

> «همین الان چه خبره؟» — نمای عملیاتی پلتفرم برای ادمین، بدون دادهٔ ساختگی.

## چه چیزی ساخته شد

دو نمای عملیاتی، هر دو readmodel خالص در `packages/core` و UI در `apps/web`:

### ۱. مرکز عملیات — `/admin/operations`

- **readmodel:** `operations/readmodel.ts` → `computeOperationsSnapshot(occurrences, orders, tickets, requests, now)`
  - `OpsSnapshot`: نوبت در جریان، در آستانهٔ شروع، درخواست‌های باز (+سن قدیمی‌ترین)،
    هولد منقضی/نزدیک انقضا، بلیت صادر، ورود موفق، درآمد قطعی.
  - `OpsSignal` با severity `info | warning | critical` — فقط سیگنال‌هایی که ورودی‌ها
    واقعاً پشتیبانی می‌کنند مشتق می‌شود (هیچ عددی اختراع نمی‌شود).
- **دمو:** `operations/demo-ops.ts` → `demoOperationsSnapshot(now)` با `demo:true` و
  `source:"planchie-demo"`.
- **UI:** server component (gate ادمین) → client `OperationsAdmin` (فقط `import type`).

### ۲. کانال‌های من — `/admin/channels`

- **readmodel:** `channel-admin/readmodel.ts` → `computeChannelAdminSnapshot(channels, plans, occurrences, orders, tickets, requests, now)`
  - `ChannelAdminRow`: پلن / نوبت / درخواست باز / سفارش قطعی / درآمد (تومان) / ورود موفق،
    مرتب‌شده بر اساس درآمد نزولی.
  - `funnel`: پلن → نوبت → درخواست → سفارش قطعی → بلیت صادر → ورود.
    عمداً **مرحلهٔ «نمایش/کلیک» حذف شده** چون event store وجود ندارد — نه ساختگی، نه حذف خاموش.
  - `channelAdminToCsv(snapshot)` — خروجی CSV با هدر فارسی.
- **دمو:** `channel-admin/demo-channel-admin.ts` → `demoChannelAdminSnapshot(now)`.
- **UI:** server component (gate ادمین) → client `ChannelsAdmin` + جدول + قیف.
- **CSV:** `GET /api/admin/channels/export` — ادمین فقط، `text/csv; charset=utf-8` با BOM
  (سازگار با Excel فارسی)، `Content-Disposition: attachment`.

## دستاوردهای زیرساختی

- getterهای `occurrenceId` به `Order` و `Ticket` اضافه شد (قبلاً از `toJSON()` در دسترس نبود
  و readmodel کانال به آن نیاز داشت) — هم‌خوان با `Occurrence.planId`.
- مرز سمت کلاینت/سرور: client components هرگز barrel `@planchie/core` را import نمی‌کنند
  (node:crypto / postgres را به باندل کلاینت می‌کشد) — فقط `import type`؛ snapshot روی سرور
  محاسبه و به‌عنوان props ارسال می‌شود.

## چه چیزی صادقانه عقب افتاد (نه «انجام‌شده»)

| قابلیت | دلیل عقب‌افتادن |
|---|---|
| جریان زندهٔ SSE (snapshot اولیه + cursor + بازیابی قطع) | نیازمند PG واقعی + جدول outbox/event — روی این ماشین PG/داکر در دسترس نیست؛ CI هم هنوز این مسیر را اجرا نمی‌کند |
| نقش‌های عملیاتی ریزدانه (support/finance/ops/auditor) | مدل auth فعلاً فقط `user/curator/admin` دارد؛ نیازمند migration + بازطراحی permission — جدا از این فاز |
| اعداد واقعی (نه دمو) | در حالت بدون دیتابیس، تنها منبع صادق دادهٔ برچسب‌خوردهٔ دمو است |

هر سه مورد در UI صراحتاً به‌عنوان «دادهٔ دمو / هنوز متصل نشده» برچسب خورده‌اند، نه به‌عنوان
قابلیت فعال.

## گیت‌ها

- `pnpm typecheck` ✓ · `pnpm lint` ✓ (بدون warning) · `npx vitest run packages/core` ✓
  (۱۸۵ تست / ۱۹ فایل، شامل ۸ تست جدید `operations` + `channel-admin`).
- بازرسی بصری `/admin/channels` در مرورگر: جدول، قیف، جمع کل، برچسب دمو — بدون overflow افقی.
- `GET /api/admin/channels/export` بدون سشن → `401` (گیت ادمین تأیید شد).
