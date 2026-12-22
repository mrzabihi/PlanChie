# NEXT.md — وضعیت اجرای PlanChie-Delivery-V2 (2026-12-08)

## سند مرجع
`D:\PlanChie\PlanChie-Delivery-V2.md` (۶۰۵۳ خط) و `D:\PlanChie\PlanChie-Delivery.md` (نسخهٔ قبل).
هر دو مستقیم در ریشهٔ repo قابل دسترسی‌اند — نیازی به zip نیست.
فازها: 0=ممیزی | 1=Hero+لندینگ | 2=Navigation | 3=پروفایل/تنظیمات/گذرنامه | 4=محتوا+سوپرادمین | 5=تست.

## انجام‌شده و تأییدشده در این نشست (مرورگر + evaluate_script)
1. **#28 Hero** — فلش prev/next دیگر روی عنوان نمی‌افتد (رفع ساختاری `position:static`؛ تأیید prevHits/nextHits=[] در 1379px). auto-rotation OFF پیش‌فرض.
2. **#27 (بخش Hero)** — موبایل: متن اول، تصویر clay فشرده (`min(80%,340px)`، وسط‌چین) به‌جای «تصویر تمام‌عرض بالای متن»؛ خط طلایی زیر عنوان نازک‌تر (`.lp-mark::after` از 0.34em/42% → 0.12em/32%). تأیید در 320/390/1280 (بدون overflow افقی).
3. **#26 Navigation** — سایدبار ۴ گروه (امروز/برنامه‌ها/زندگی من/بیشتر) ۲۱ آیتم + مجله خارجی؛ nscrollable؛ ۱۰ صفحه placeholder صادقانه (SectionShell) برای صفر dead-link.
4. **#31 تاریخ تولد شمسی** — `JalaliDateField` (۳ سلکت) + clamp اسفند (تأیید مرورگر: اسفند 1402 → 29 روز، مقدار clamp شد). subpath `@planchie/core/jalali`.
5. **#25 داشبورد پروفایل «زندگی من»** — نوار تکمیل واقعی (۶ فیلد)، ۳ کارت آمار (تجربه/پلن/دعوتنامهٔ فعال از read-model واقعی `listMyInvites`)، CTA زمینه‌ای، میانبر تنظیمات+گذرنامه. **هر دو سناریو تأیید مرورگر:** کاربر خالی (0٪، 0/0/0، CTA کامل‌کردن) و کاربر فعال (50٪ بعد از ذخیره نام/شهر، نام نمایش «علی»، CTA صحیح).
6. تست‌ها: **462 passed / 17 skipped / 0 failed** (۳ تست جدید `completion.test.ts`). تایپچک سبز (core + web).

## امنیت SE01–SE06 — بازبینی و رفع (انجام 2026-12-08)
دو بازبینی مستقل read-only (ecc:security-reviewer) انجام شد. رفع‌شده و تست‌شده:
- **SE02 (بالا):** `assertNoDevAuthInProduction` حالا در production برای غیاب/placeholder بودن `OTP_PEPPER`/`OTP_SECRET` fail-closed می‌شود (`dev-mode.ts`) + ۲ تست جدید. تایپ‌چک و تست سبز (464/17).
- **SE01 (نشت داده):** صفحهٔ `plans/[id]` حالا برای غیر-host فقط `status !== draft/pending_review` را نشان می‌دهد؛ پیش‌نویس/در-بازبینی با لینک لخت دیگر نشت نمی‌کنند.
- **SE05 (rate-limit):** `GET /api/discovery` اکنون per-IP (120/دقیقه) محدود است + 429 از طریق AppError.
- **SE05 (rate-limit دور زدن Origin):** قفل دعوت حالا به‌جای `Origin` (کنترل‌شده توسط مهاجم) روی هویت سرورساختهٔ کلاینت (IP) کلید می‌خورد؛ چرخش Origin دیگر سطل حد را تازه نمی‌کند (`invite.usecase.ts` + `unlock/route.ts`).

**تعویق‌یافته (با دلیل، برای #30/فازهای بعد):**
- SE01 دعوت: `createInvite` مالکیت `planId` را چک نمی‌کند (جعل ارجاع، impact کم؛ چک مالکیت نیازمند تغییر تست‌های dev-store است).
- SE01 curator: `reviewCategory` در `buildMagazineActor` بسته نشده چون مدل `CurrentUser` فیلد «سرویس/دسته» ندارد → نیازمند تغییر اسکیمای نقش است (جزو گردش بررسی #30).
- SE04: `interests.tsx` انتخاب علایق را زیر کلید سراسری `planchie-interests` ذخیره می‌کند (فقط world-id، نه PII) → scope با userId.
- SE03: آپلود تصویر اصلاً وجود ندارد (N/A) — هنگام ساخت باید magic-byte + سقف سایز + پاک‌سازی + حفظ آواتار قبلی پیاده شود.
- SE04/SE06: تأیید نهایی نیازمند runtime (هدر Cache-Control) و CI (rollback migration) است.

## باقی‌مانده (اولویت)
- **#27 (باقی)** — فشرده‌سازی سکشن‌های بعدی + Grid/Container Query توازن فضای خالی (ذهنی، نیاز به بازبینی بصری).
- **#30 محتوا+سوپرادمین** — ۱۰۰۰ پلن استیجینگ + گردش بررسی (پیش‌نویس اولیه/در انتظار بررسی/نیازمند اصلاح/تأییدشده/منتشرشده/بایگانی)؛ حذف برچسب «نمونه/نمایشی/Mock» از UI مصرف‌کننده فقط پس از وجود محتوای واقعیِ تأییدشده (نه قبلش — وگرنه افشای دادهٔ جعلی). وابسته: فیلد «سرویس/دسته» برای curator (بالا).
- **فاز ۳ (باقی)** — تنظیمات (ST01–09)، گذرنامه (PS01–08). **فاز ۴** — جست‌وجو (SR01–09) و غیره.

## قیود
- بدون commit/push/deploy بدون تأیید مالک. اسکرین‌شات «Unsupported Image» → verify با `evaluate_script`.
- dev server :3000 روشن؛ `pnpm build` حین اجرای dev ممنوع.
- dev auth OTP؛ تلفن ادمین 09121111002؛ `DEV_OTP_CODE=405405` (`.env.local`، هرگز افشا نشود).
- بدون Postgres/Docker محلی — شاخه prod فقط تایپچک استاتیک؛ migration محلی اجرا نمی‌شود (SE06 را محدود می‌کند).
- دادهٔ تستی واردشده در dev-store (نام «علی ضیایی»+تهران برای سناریوی فعال) موقتی است؛ dev-store با ری‌استارت dev پاک می‌شود.
- صفحات Chrome (MCP) ۱–۳ در /profile احرازشده؛ صفحهٔ ۴ در /map.
- `docs/execution/{stories.json,progress.json,gate.mjs}`؛ release gate: `cd docs/execution && node gate.mjs --release`.
