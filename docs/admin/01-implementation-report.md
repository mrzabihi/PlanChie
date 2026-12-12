# پنل ادمین — گزارش پیاده‌سازی (فاز ۰ تا ۸)

> تاریخ: ۲۰۲۶-۱۲-۱۲ · وضعیت: پیاده‌سازی‌شده و تأییدشده در محیط توسعه
> این گزارش فقط چیزهایی را «تکمیل‌شده» می‌نامد که در مرورگر/تست واقعی دیده شده‌اند.

## ۱. خلاصه

پنل ادمین (`apps/admin`، پورت ۳۰۰۱) از یک صفحهٔ تک‌کارتی به یک **مرکز کنترل کامل با ۱۶ مسیر** تبدیل شد:
پوستهٔ RTL با سایدبار سمت راست، داشبورد اجرایی روی دادهٔ واقعی، شش ماژول داده، ماتریس دسترسی،
تنظیمات امنیتی، و خروجی CSV/XLSX با محافظت از تزریق فرمول.

## ۲. معماری داده (تصمیم کلیدی)

`apps/admin` و `apps/web` دو پروسهٔ جدا هستند؛ dev store در حافظهٔ پروسهٔ web است. راه‌حل:
**admin یک BFF نازک است** که با `ADMIN_SERVICE_TOKEN` (مقایسهٔ timing-safe) به
`apps/web/api/internal/admin/*` وصل می‌شود. منبع واحد حقیقت حفظ شد؛ هیچ store دوم ساخته نشد.

```
apps/admin (3001) ──Bearer token──▶ apps/web /api/internal/admin/* ──▶ core readmodels
```

اگر توکن تنظیم نشده باشد، API داخلی ۵۰۳ و UI حالت صادقانهٔ «پل داده پیکربندی نشده» نشان می‌دهد — هرگز عدد ساختگی.

## ۳. مسیرهای پیاده‌شده (همه با session واقعی ۲۰۰ شدند)

| مسیر | منبع داده | وضعیت |
|---|---|---|
| `/dashboard` | bridge overview | ۷ KPI + ۴ نمودار + جدول آخرین پلن‌ها |
| `/users` | bridge users | جدول، بدون نشت هش/ایمیل |
| `/plans` | bridge plans | جدول با وضعیت/قیمت/ظرفیت |
| `/groups` | bridge groups | جدول |
| `/invitations` | bridge invitations | دعوت‌نامه + دسترسی |
| `/calendar` | bridge plans (startsAt) | گروه‌بندی روزانه |
| `/passports` | bridge passports | KPI + جدول |
| `/reputation` | bridge reputation | سه هویت مستقل، هرگز ترکیب نمی‌شوند |
| `/operations` | bridge operations | حالت صادقانهٔ «دادهٔ عملیات در دسترس نیست» |
| `/tickets` | — | صفحهٔ واقعی با وضعیت «جدول ساخته نشده» |
| `/staff` | admin dev store | فهرست حساب‌های ادمین، بدون هش/TOTP |
| `/roles` | core RBAC | ماتریس ۲۸ مجوز × ۵ نقش + نشان دو‌نفره |
| `/settings` | env | وضعیت محیط |
| `/settings/security` | session + account | سیاست نشست |
| `/integrations` | env presence | وضعیت واقعی سرویس‌ها، بدون نشت کلید |
| `/faq` | — | صفحهٔ واقعی با وضعیت «جدول ساخته نشده» |

## ۴. خروجی (CSV/XLSX)

- `GET /api/export/[resource]?format=csv|xlsx` — یک endpoint، مجوز سرور-ساید مستقل از UI.
- CSV: BOM UTF-8 (فارسی در Excel)، CRLF، نقل‌قول RFC 4180.
- XLSX: نویسندهٔ **بدون وابستگی** (ZIP + SpreadsheetML با `node:zlib`) — چون AG Grid XLSX تجاری است و ExcelJS وابستگی سنگین. شامل شیت خلاصه (عنوان/تاریخ/بازه/فیلترها) + شیت داده با هدر یخ‌زده، auto-filter، عرض ستون.
- **محافظت از تزریق فرمول**: هر سلول رشته‌ای از `sanitizeCellText` می‌گذرد (`= + - @ \t \r` → پیشوند `'`) و در XLSX به‌صورت `inlineStr` نوشته می‌شود، هرگز `<f>`.

## ۵. امنیت

- نشست ادمین مستقل، HttpOnly/SameSite=Strict، TOTP، `__Host-` در تولید.
- هر صفحه `requirePermission` دارد؛ هر API مجوز را مستقل چک می‌کند (پنهان‌کردن منو مرز امنیتی نیست).
- هیچ هش رمز، secret، یا کلید API در UI/باندل/لاگ نیست (تأییدشده در snapshotها).
- توکن سرویس فقط از env سرور، مقایسهٔ timing-safe.

## ۶. تأیید (شواهد)

- `npx tsc -b` → EXIT=0
- `npx eslint apps/admin/src` → پاک
- `pnpm --filter @planchie/admin build` → موفق، ۲۶ مسیر
- `npx vitest run` → ۵۸۳ تست پاس، ۰ شکست (شامل ۸ تست خروجی/تزریق)
- `node scripts/e2e-admin.mjs` → **۵۶/۵۶** (bootstrap → setup با TOTP واقعی → login → ۱۶ مسیر → bridge → export)
- بازرسی بصری واقعی با snapshot بدون secret: چیدمان RTL، سایدبار سمت راست، موبایل off-canvas، بدون overflow افقی.

## ۷. باگ‌های واقعی که در بازرسی پیدا و رفع شد

1. **حلقهٔ ریدایرکت**: middleware با دیدن کوکی کهنه `/login → /dashboard` می‌فرستاد و layout برمی‌گرداند. رفع: حذف shortcut کوکی؛ login page خودش session معتبر را redirect می‌کند.
2. **سایدبار در سمت چپ RTL**: `grid-template-columns: 1fr var(--sidebar-w)` در RTL ستون ۲ را چپ می‌گذاشت. رفع: `var(--sidebar-w) 1fr` + `grid-column: 1`.
3. **main در ردیف ۲**: بدون `grid-row` صریح. رفع: `grid-row: 1`.
4. **وضعیت `approved` ترجمه‌نشده**: به `planStatusBadge` اضافه شد.

## ۸. آنچه هنوز پیاده نشده (صادقانه)

| قابلیت | مانع |
|---|---|
| افزودن ادمین جدید / تعلیق | نیازمند جدول حساب ادمین در DB + maker-checker |
| تیکت‌های پشتیبانی | جدول تیکت وجود ندارد |
| FAQ / محتوا | جدول محتوا وجود ندارد |
| کلیدهای AI از UI | نیازمند جدول پیکربندی رمزنگاری‌شده |
| Feature flags | جدول `feature_flag` وجود ندارد |
| نمودارهای پیشرفته (funnel/cohort/sankey) | دادهٔ رخداد/سفارش در dev store نیست |
| فیلتر تاریخ/مقایسه | نیازمند لایهٔ aggregation روی دادهٔ واقعی |

این‌ها به‌صورت صفحهٔ واقعی با پیام دقیق «چه چیزی کم است» ارائه شده‌اند — نه دکمهٔ بی‌عملکرد.
