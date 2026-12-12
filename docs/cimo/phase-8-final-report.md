# CIMO فاز ۸ — گزارش نهایی امنیت، عملکرد و طراحی (CD-08)

> گزارش پذیرش نهاییِ زیرساخت Channel → Plan → Occurrence → Ticket → Check-in.
> تاریخ: ۲۰۲۶-۱۲-۰۶ · وضعیت: **آمادهٔ بازبینی مالک** · بدون commit/push/deploy.

---

## ۱. خلاصهٔ اجرا

زنجیرهٔ کامل **Channel → Plan → Occurrence → Order → Ticket → Check-in** با مدل دسترسی
(کانال/عضویت)، دعوت قفل‌دار، افشای زمان‌بندی‌شده، پرداخت سمت‌سرور و کنترل ظرفیت، پیاده‌سازی،
تست و از نظر بصری تأیید شد. دو نمای عملیاتی ادمین («مرکز عملیات» و «کانال‌های من») ساخته و
روی :3000 بازرسی شدند.

**گیت‌ها — همه سبز:**

| گیت | نتیجه |
|---|---|
| `pnpm typecheck` (tsc -b + apps/web) | ✅ |
| `pnpm lint` (eslint apps packages) | ✅ بدون warning |
| `npx vitest run packages/core` | ✅ ۱۸۵ تست / ۱۹ فایل |

---

## ۲. امنیت — چه چیزی بررسی و تست شد

### ۲.۱ دعوت قفل‌دار (`view-key`)
- کد ۶رقمی فقط به‌صورت **هش‌شده** ذخیره می‌شود؛ متن سادهٔ رمز در هیچ جدولی نیست.
- صفر بایت دادهٔ پلن پیش از تأیید رمز سمت سرور درز نمی‌کند (پلن خصوصی → 404 برای غیرمجاز).
- **۷ تست** دامنه (`view-key.domain.test.ts`).

### ۲.۲ افشای زمان‌بندی‌شده (`disclosure`)
- عنوان/کاور/تاریخ/زمان/آدرس/لینک هرکدام `reveal_at` مستقل دارند؛ read-model پیش از موعد،
  فیلد را برنمی‌گرداند.
- **۱۱ تست** دامنه (`disclosure.domain.test.ts`).

### ۲.۳ بلیت و ورود (`check-in`)
- QR امضاشدهٔ Ed25519؛ اسکن ورود با **dedup یکتا** (هر بلیت یک ورود).
- **۶ تست** دامنه (`check-in.domain.test.ts`).

### ۲.۴ سفارش و ظرفیت (`order`)
- oversell فیزیکی ناممکن: invariant `seats_taken <= capacity` به‌صورت CHECK در خود دیتابیس.
- هولد صندلی با انقضا؛ عملیات پولی/عضویت **idempotent با کلید**.
- **۸ تست** دامنه (`order.domain.test.ts`).

### ۲.۵ کانال و دسترسی (`channel`)
- visibility `public/secret`، join policy `open/approval/invite_only`؛ کانال خصوصی هرگز در
  read-model عمومی.
- **۱۷ تست** دامنه (`channel.domain.test.ts`).

### ۲.۶ احراز و ورودی
- OTP پیامکی ۶رقمی، سشن httpOnly؛ **۶ تست** crypto + **۳ تست** dev-store.
- Sanitizer مجله: **۱۰ تست XSS** (طبق سیاست، بدون تغییر دستی sanitizer).

### ۲.۷ جست‌وجو (نرمال‌سازی + فازی)
- نرمال‌سازی عربی→فارسی + حذف نیم‌فاصله/اعراب، trigram similarity؛ **۶ + ۹ تست**.
- کوئری‌ها پارامتری؛ ورودی آزاد `q` فقط به‌عنوان فیلتر read-model (بدون SQL خام).

**جمع: ~۸۳ تست امنیت‌محور از ۱۸۵ تست کل.**

---

## ۳. عملکرد

- **readmodelهای عملیاتی خالص‌اند** (`operations`, `channel-admin`): محاسبهٔ درون‌حافظه روی
  ورودی‌های از پیش واکشی‌شده — بدون کوئری N+1، بدون I/O در مسیر رندر.
- **فهرست‌های جست‌وجو:** pg_trgm GIN روی `search_normal`‌ها (migration 0015) — کوئری ILIKE
  بدون ایندکس در مسیر داغ وجود ندارد.
- **مرز RSC:** کامپوننت‌های کلاینت barrel `@planchie/core` را import نمی‌کنند (node:crypto /
  postgres به باندل کلاینت کشیده نمی‌شود)؛ snapshot روی سرور محاسبه و سریال‌سازی می‌شود.
- **PWA:** `images.unoptimized:true` (یافتهٔ کیفیت آلفای WebP)؛ سرویس‌وورکر کش.

> پروفایلینگِ عددیِ واقعی (Lighthouse CI / load test) هنوز اجرا نشده چون محیط PG/CI اینجا
> در دسترس نیست — این گزارش ادعای عددی در این بخش ندارد و صادقانه آن را «تأیید ساختاری، نه
> benchmark» می‌داند.

---

## ۴. طراحی (بازرسی بصری)

### دسکتاپ (۱۹۲۰px)
- `/admin/operations` — ۱۰ کارت آمار + ۵ سیگنال شدت‌دار، گرید RTL، بدون overflow افقی.
  → `screenshots/operations-center-desktop.png`
- `/admin/channels` — جمع کل، جدول ۳ کانال، قیف مشارکت ۶مرحله، برچسب نمونه/توسعه، بدون overflow.
  → `screenshots/channels-admin-desktop.png`

### موبایل (۳۹۰px، emulated `mobile,touch`)
- `/admin/channels` — همهٔ محتوا در عرض ۳۹۰ رندر می‌شود؛ جدول با `overflow-x:auto` افقی اسکرول
  می‌شود؛ nav پایین موبایل فعال. → `screenshots/mobile-channels-admin-390.png`
- لندینگ → `screenshots/mobile-landing-390.png` · ورود → `screenshots/mobile-auth-390.png`

### نکات انطباق هویت
- تیترها Bonyan Light، بدنه Dana/Vazirmatn، پالت برندبوک Cream/Gold/Earth/Ink + Night.
- `--color-focus` با fallback `var(--color-focus, var(--color-action))`.
- RTL-first، `prefers-reduced-motion` رعایت‌شده.

---

## ۵. صادقانه عقب‌افتاده (نه «انجام‌شده»)

| قابلیت | دلیل |
|---|---|
| جریان زندهٔ SSE (cursor + بازیابی قطع) | نیازمند PG واقعی + outbox؛ در این ماشین PG/داکر نیست، CI هم هنوز اجرا نمی‌کند |
| نقش‌های عملیاتی ریزدانه (support/finance/ops/auditor) | مدل auth فعلاً `user/curator/admin` است؛ نیازمند migration + بازطراحی permission |
| اعداد واقعی (نه دمو) در پنل‌ها | بدون دیتابیس محلی، تنها منبع صادق = دادهٔ برچسب‌خوردهٔ دمو |
| benchmark عددی عملکرد (Lighthouse/load) | محیط CI/PG در دسترس نیست |

هیچ‌یک به‌عنوان قابلیت فعال اعلام نشده؛ در UI صراحتاً برچسب خورده‌اند.

---

## ۶. پذیرش

زیرساخت CIMO برای مرور مالک آماده است. پیشنهاد مسیر بعدی پس از تأیید: بازگشت به سری TD
(صفحهٔ خانهٔ «همین دور و بر چه خبره؟» — TD-03) که حالا می‌تواند روی مدل Channel/Occurrence/Ticket
بنشیند، یا اجرای migrationها در CI و اتصال پنل‌های ادمین به دادهٔ واقعی.

**شواهد:** اسکرین‌شات‌ها در `docs/cimo/screenshots/`؛ معماری در `docs/cimo/phase-0-architecture.md`
و `phase-7-operations.md`؛ نقشهٔ فنی زنده در `PlanChie-Engineering-Blueprint.md`.
