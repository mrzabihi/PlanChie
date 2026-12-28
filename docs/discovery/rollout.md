# انتشار و بازگشت — کشف، نقشه و ساخت پلن (P0)

> سند انتشار دستور اجرایی `PlanChie_SIMO_Discovery_Map_FA.md` (بند ۷).
> تاریخ: ۲۰۲۶-۱۲-۲۸ · شاخه: `feat/discovery-p0` · HEAD: `4e27dea`
> هیچ استقرار عمومی، خرید سرویس، ارسال دعوت واقعی، رزرو واقعی یا پرداختی انجام نشده است.

## دامنهٔ انتشار

| بخش | فایل‌ها | نوع تغییر | برگشت‌پذیر |
|---|---|---|---|
| مدل هستهٔ کشف | `packages/core/src/discovery/*` (access, add-to-plan, analytics, cursor, day-plan, decision-card, map, map-interaction, query, readmodel, time, types) | افزودنی | بله |
| دادهٔ مرجع تست | `reference-fixture.ts` · `reference-scenarios.test.ts` | فقط تست | بله (حذف فایل) |
| use-caseهای پلن | `packages/core/src/plan/join-plan.usecase.ts` · `add-stop.usecase.ts` | افزودنی | بله |
| مسیرهای API | `/api/plans/[id]/join` · `/api/plans/[id]/stops` | افزودنی | بله |
| سیم‌کشی وب | `map-explorer.tsx` · `decision-card-meta.tsx` · `confidential-location-note.tsx` · `add-to-plan-action.tsx` · `join-plan-action.tsx` · `discover-client.tsx` · `map-client.tsx` | تغییر سازگار | بله |
| migration | `packages/db/migrations/0052_plan_stop_source.sql` | افزودن ستون منبع به `plan_stop` | بله (ستون‌ها nullable) |

## ترتیب انتشار (پیشنهادی)

1. **migration 0052** — فقط ستون‌های `source_kind`، `source_id`، `occurrence_id`، `venue_id`، `plan_version` را به `plan_stop` اضافه می‌کند. هیچ داده‌ای حذف یا تغییر نمی‌شود. روی Postgres 16 اعمال شود.
2. **هسته** — `@planchie/core` بدون تغییر قرارداد قبلی؛ فقط exportهای جدید.
3. **API** — دو مسیر جدید `/api/plans/[id]/join` و `/api/plans/[id]/stops`؛ هر دو احراز هویت و مجوز سمت سرور دارند.
4. **وب** — سیم‌کشی نقشه/فهرست/کارت تصمیم/افزودن به پلن.

## پرچم‌ها و تنظیمات

| متغیر | کاربرد | مقدار محرمانه؟ | یادداشت |
|---|---|---|---|
| `NESHAN_API_KEY` | نقشه و مسیریابی | بله — فقط در env | برای تست‌های مرجع لازم نیست؛ برای سرویس واقعی لازم است |
| `DEV_OTP_CODE` | ورود آزمایشی | بله — فقط env توسعه | در تولید استفاده نمی‌شود |
| `PLANCHIE_ADMIN_DEV_STORE` | جداسازی store تست ادمین | خیر | فقط اسکریپت‌های QA |

هیچ مقدار محرمانه‌ای در این سند، کد، گزارش، تصویر یا Git ثبت نشده است.

## گیت‌های پیش از انتشار

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm audit:security
pnpm audit:ui-text
pnpm build
```

نتیجهٔ اجراشده در این بخش:

| گیت | دستور | نتیجه |
|---|---|---|
| تست مرجع | `npx vitest run packages/core/src/discovery/reference-scenarios.test.ts` | ۴۲ موفق |
| کل کشف | `npx vitest run packages/core/src/discovery` | ۱۸۹ موفق (۱۰ فایل) |
| مسیرهای پلن | `npx vitest run "apps/web/src/app/api/plans"` | ۱۸ موفق (۲ فایل) |
| typecheck هسته | `npx tsc -b packages/core --noEmit` | بدون خطا |
| سرور محلی | `curl -o /dev/null -w "%{http_code}" http://localhost:3000/discover?when=tonight` | ۲۰۰ |

گیت‌های کامل (`pnpm verify`، `pnpm build`) در وظیفهٔ #۱ اجرا و ثبت می‌شوند.

## پایش پس از انتشار

- رویدادهای تحلیلی مجاز: `discovery_view`، `filter_applied`، `area_search`، `marker_selected`، `detail_opened`، `plan_stop_added`، `join_requested`، `booking_confirmed`، `map_failed`.
- هیچ اطلاعات تماس، متن جست‌وجوی خام، موقعیت دقیق یا شناسهٔ خصوصی ثبت نمی‌شود (`sanitizeEvent` کلیدهای ممنوع را رد می‌کند).
- موفقیت فقط از تأیید سرور ثبت می‌شود؛ retry با `dedupKey` دوباره شمرده نمی‌شود.
- **سیم‌کشی وب (وظیفهٔ #۵):**
  - سینک واحد: `packages/core/src/discovery/analytics-store.ts` (فقط حافظهٔ تست، قابل حذف با `devResetDiscoveryEvents`).
  - مسیر دریافت عمومی: `POST /api/discovery/events` (محدودیت ۱۲۰ درخواست در دقیقه به‌ازای هر IP، فقط رویدادهای غیرموفق؛ رویداد موفق از این مسیر رد می‌شود).
  - فرستندهٔ کلاینت: `apps/web/src/lib/discovery-analytics.ts` (فقط فیلدهای مجاز؛ `keepalive`؛ خطا هرگز به کاربر نشان داده نمی‌شود).
  - `discovery_view` در `/discover` و `/map`؛ `filter_applied` با کلیدهای تغییر‌یافته (نه مقدار)؛ `marker_selected` و `area_search` و `detail_opened` و `map_failed` در `map-explorer.tsx` (مبدأ `/discover-map` برای نمای نقشهٔ کشف و `/map` برای صفحهٔ نقشه)؛ `detail_opened` در `rail-card.tsx` و `discover-client.tsx`.
  - موفقیت‌ها فقط از مسیرهای تأییدشدهٔ سرور: `plan_stop_added` از `POST /api/plans/[id]/stops` (فقط وقتی `result.created`)، `join_requested` از `POST /api/plans/[id]/join` (فقط وقتی نتیجه `already` نیست)، `booking_confirmed` از `POST /api/tickets` (با `dedupKey` روی شناسهٔ بلیت؛ retry همان بلیت را برمی‌گرداند و دوباره شمرده نمی‌شود).
  - `dedupKey` پیش از ذخیره هش می‌شود تا شناسهٔ خصوصی در سینک نماند.
  - خلاصهٔ تجمیعی (فقط شمارش، بدون payload خام) از `GET /api/internal/admin/bi` در فیلد `discoveryEvents` برگردانده می‌شود.
  - تست‌ها: `packages/core/src/discovery/analytics-store.test.ts` (۹ تست) و `apps/web/src/app/api/discovery/events/route.test.ts` (۶ تست).

## روش بازگشت

| سناریو | اقدام |
|---|---|
| بازگشت کامل کد | `git revert 4e27dea 033fec0` |
| بازگشت فقط وب | `git revert 4e27dea` |
| بازگشت migration | ستون‌های ۰۰۵۲ nullable هستند؛ `ALTER TABLE plan_stop DROP COLUMN ...` فقط در صورت نیاز و با تأیید مالک |
| خاموش‌کردن مسیرهای جدید | مسیرهای `/api/plans/[id]/join` و `/api/plans/[id]/stops` افزودنی‌اند و مصرف‌کنندهٔ قبلی ندارند؛ حذف فایل مسیر کافی است |
| دادهٔ مرجع | فقط در حافظهٔ تست؛ حذف `reference-fixture.ts` و `reference-scenarios.test.ts` کافی است |

## ریسک‌ها و محدودیت‌ها

- **D09 (مکان‌های مکمل)** و **D11/D12** در P0 نیستند و در P1 باقی می‌مانند.
- **D10** فقط در هسته (`day-plan.ts`) پیاده شده و UI مسیر/توقف آن سیم‌کشی نشده است.
- **تحلیل رفتار** در وب سیم‌کشی شد (وظیفهٔ #۵)؛ سینک فقط حافظهٔ تست است و در تولید به جدول پایدار وصل نیست (تصمیم P1).
- **عملکرد** روی ۱۰۰۰ و ۱۰هزار رکورد اندازه‌گیری شد (بخش «عملکرد» در `acceptance.md`): p95 جست‌وجوی داخلی ۲۷٫۷ و ۲۶۳٫۶ میلی‌ثانیه، بازخورد انتخاب محلی زیر ۰٫۱ میلی‌ثانیه. زمان سرویس بیرونی و بارگذاری اول اندازه‌گیری نشده است.
- **سرویس واقعی نقشه/مسیریابی** در تست‌های مرجع استفاده نشد؛ نتیجهٔ سرویس واقعی جداگانه گزارش می‌شود.
