# Decision Log — PlanChie

> تصمیم‌های مالک محصول. هر تصمیم تاریخ، دلیل، و اثر دارد.
> تصمیم‌های D1–D3 در ADR-0001/0002/0003 ثبت شده‌اند.

---

## D1 — Stack و Hosting ✅
**تصمیم:** Next.js 15 (App Router) + React 19 + TypeScript + Node 22 + PostgreSQL 16 + pgvector.
**تاریخ:** ۲۰۲۶-۱۱-۲۹ · **ADR:** 0001

## D2 — دیتابیس ✅
**تصمیم:** PostgreSQL 16 تنها store؛ pgvector برای بردار؛ Redis فقط cache.
**تاریخ:** ۲۰۲۶-۱۱-۲۹ · **ADR:** 0002

## D3 — احراز هویت ✅
**تصمیم:** OTP موبایل (اصلی) + email magic link (جایگزین)؛ نشست HttpOnly در Postgres.
**تاریخ:** ۲۰۲۶-۱۱-۲۹ · **ADR:** 0003

## D4 — روش تأیید تکمیل (ضدتقلب) ✅
**تصمیم:** **سه‌لایه، به‌ترتیب اعتماد:**
1. **Check-in اسکن‌شده** توسط staff مجاز (قوی‌ترین سیگنال).
2. **تأیید Host** پس از رویداد (برای Planهای کوچک بدون staff).
3. **تأیید متقابل شرکت‌کننده** (اختیاری، opt-in، حداقل ۲ نفر) — فقط به‌عنوان تقویت، نه تنها منبع.

**قاعده:** «Verified Completed Participation» = check-in **یا** (host-confirm + حداقل یک سیگنال دوم). self-report تنها کافی نیست.
**اثر:** North Star از دادهٔ قابل‌اثبات؛ `CheckIn`/`AttendanceVerification` منبع حقیقت.

## D5 — Capacity نامحدود ✅
**تصمیم:** **مجاز است** (`capacity = NULL` یعنی نامحدود). اما:
- Plan نامحدود نمی‌تواند «Full» شود.
- برای Plan پولی، نامحدود فقط با تأیید صریح Host و برچسب شفاف.
- Waitlist فقط برای Plan محدود.
**اثر:** CHECK constraint باید NULL را مجاز کند؛ invariant I1 فقط وقتی capacity NOT NULL اعمال می‌شود.

## D6 — Recurring Plan در MVP ✅
**تصمیم:** **خارج از MVP.** مدل‌سازی می‌شود (`PlanSchedule.rrule`) اما UI/منطق تکرار در R9.
**اثر:** MVP فقط One-time؛ schema آماده است.

## D7 — نمایش هویت شرکت‌کنندگان ✅
**تصمیم:** **پیش‌فرض محافظه‌کارانه:** فقط تعداد، نه هویت. Host می‌تواند per-Plan opt-in کند که نام نمایشی اعضا دیده شود. هرگز لیست عمومی بدون opt-in.
**اثر:** field-level visibility (سند ۰۴ §5)؛ `Plan.show_participants` boolean.

## D8 — Retention و حذف حساب ✅
**تصمیم:**
- حذف حساب → **soft-delete فوری** (دسترسی قطع) + **anonymization طی ۳۰ روز**.
- دادهٔ مالی (Payment/Order) طبق الزام قانونی نگه داشته می‌شود اما anonymized.
- AuditLog نگه داشته می‌شود (بدون PII مستقیم).
- Export کامل دادهٔ کاربر قبل از حذف در دسترس است.
**اثر:** ADR-0012؛ job حذف زمان‌بندی‌شده.

## D9 — Worlds نهایی ✅
**تصمیم:** **۷ World** طبق سند محصول: آرامش، ماجراجویی، اجتماعی، خلاقیت، فرهنگ، طبیعت، شبانه. نام‌ها در R3 با محتوا نهایی می‌شوند اما ساختار ۷تایی ثابت است.
**اثر:** IA و taxonomy؛ `World` به‌عنوان taxonomy، نه جدول جدا در MVP (enum/slug).

## D10 — استخراج SVG لوگو/Chiyo ✅
**تصمیم:** **کار R1.** تا استخراج، JPG مرجع است. SVG برداری الزامی برای production (کیفیت در همه اندازه‌ها). لوگو محافظت‌شده — بازطراحی ممنوع.
**اثر:** task در R1؛ design tokens از پالت برندبوک.

## D11 — بررسی تحریریهٔ Planهای Host ✅
**تصمیم:** **بله، برای انتشار عمومی.** Plan که می‌خواهد در Discover/Home/sitemap دیده شود باید از `pending_review` بگذرد. Plan خصوصی (invite-only) بدون بررسی منتشر می‌شود.
**دلیل:** non-negotiable #17 (انتشار خودکار محتوای برگزارکننده ممنوع) + کیفیت قبل از کمیت.
**اثر:** مسیر `Draft → PendingReview → Published` برای Public؛ `Draft → Published` برای Private. Curator role فعال در R2.
