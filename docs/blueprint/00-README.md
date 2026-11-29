# R0 Blueprint — PlanChie? (پلن چیه؟)

> **نسخه ۱.۰ — ۲۰۲۶-۱۱-۲۹**
> وضعیت: **در انتظار تأیید مالک محصول**
> این پوشه خروجی فاز **R0 (Discovery & Blueprint)** است. تا تأیید مالک، **هیچ کدی نوشته نمی‌شود.**

---

## ۱. این Blueprint چیست

مجموعه‌ای از ۹ سند که محصول را از استراتژی تا تحویل قابل اجرا می‌کند. هر سند مستقل خوانده می‌شود،
اما با بقیه سازگار است. مرجع دانش: `PROJECT_KNOWLEDGE.md` در ریشهٔ پروژه.

---

## ۲. فهرست اسناد

| # | سند | چه چیزی پاسخ می‌دهد |
|---|---|---|
| ۰۱ | [نقشهٔ محصول](01-product-map.md) | چه می‌سازیم، برای چه کسی، مرز MVP، درخت متریک |
| ۰۲ | [مدل دامنه و ERD](02-domain-model-erd.md) | موجودیت‌ها، روابط، invariants، provenance |
| ۰۳ | [نقشهٔ سایت و IA](03-sitemap-ia.md) | مسیرها، دسترسی، حالت‌های هر صفحه، PWA |
| ۰۴ | [ماتریس مجوز](04-permission-matrix.md) | بازیگران، منابع×اقدامات، field-level visibility |
| ۰۵ | [ماشین‌های حالت](05-state-machines.md) | Plan/Membership/Order/Payment/Ticket و گذارها |
| ۰۶ | [نقشهٔ داستان](06-story-map.md) | Epic→Release، برش‌های MVP، Gherkin نمونه |
| ۰۷ | [نقشهٔ API و یکپارچه‌سازی](07-api-integration-map.md) | endpointها، webhook، adapter، analytics |
| ۰۸ | [ثبت ریسک](08-risk-register.md) | ریسک‌ها، کنترل، مالک، Gate |
| ۰۹ | [نقشهٔ تحویل](09-delivery-plan.md) | R0–R10، Gateها، R1 vertical slice |

**ADRها:** [`docs/decisions/`](../decisions/)
- [ADR-0001 Stack و Hosting](../decisions/ADR-0001-stack-and-hosting.md) — Proposed
- [ADR-0002 دیتابیس](../decisions/ADR-0002-database.md) — Proposed
- [ADR-0003 احراز هویت](../decisions/ADR-0003-authentication.md) — Proposed
- [ADR-0004 مرجعیت برندبوک](../decisions/ADR-0004-brandbook-authority.md) — **Accepted**

---

## ۳. تصمیم‌های لازم از مالک محصول (قبل از R1)

| # | تصمیم | ADR/سند | اثر |
|---|---|---|---|
| D1 | Stack و Hosting | ADR-0001 | شروع R1 |
| D2 | موتور دیتابیس + provider | ADR-0002 | schema |
| D3 | روش احراز هویت + SMS provider | ADR-0003 | auth |
| D4 | روش تأیید تکمیل (ضدتقلب) | ۰۸ Q1 | North Star |
| D5 | Capacity نامحدود مجاز است؟ | ۰۲ Q2 | مدل |
| D6 | Recurring Plan در MVP؟ | ۰۱ Q1 | مدل/UI |
| D7 | نمایش هویت شرکت‌کنندگان | ۰۴ Q1 | privacy/UX |
| D8 | Retention و حذف حساب | ۰۸ L1 | حقوقی |
| D9 | Worlds نهایی و نام‌ها | ۰۱ Q4 | IA/محتوا |
| D10 | استخراج SVG لوگو/Chiyo | ADR-0004 | برند |
| D11 | آیا Planهای Host نیازمند بررسی تحریریه‌اند؟ (non-negotiable #17) | ۰۵ §1 | R2 publish flow |

---

## ۴. چک‌لیست تأیید (Approval Checklist)

مالک محصول با تأیید این موارد، R0 را می‌بندد:

- [ ] نقشهٔ محصول و مرز MVP را تأیید می‌کنم.
- [ ] مدل دامنه و invariants را تأیید می‌کنم.
- [ ] نقشهٔ سایت و حالت‌های صفحه را تأیید می‌کنم.
- [ ] ماتریس مجوز و field-level visibility را تأیید می‌کنم.
- [ ] ماشین‌های حالت و گذارهای ممنوع را تأیید می‌کنم.
- [ ] نقشهٔ داستان و برش‌های MVP را تأیید می‌کنم.
- [ ] نقشهٔ API و قرارداد webhook را تأیید می‌کنم.
- [ ] ثبت ریسک و کنترل‌های P1 را تأیید می‌کنم.
- [ ] نقشهٔ تحویل و Gateها را تأیید می‌کنم.
- [ ] تصمیم‌های D1–D11 را مشخص می‌کنم (یا صریحاً به بعد موکول می‌کنم).

**پس از تأیید:** ADR-0001/0002/0003 به Accepted تغییر می‌کنند و **R1 Foundation** شروع می‌شود.

---

## ۵. اصولی که این Blueprint رعایت می‌کند

- Plan موجودیت مرکزی است؛ ابعاد مستقل و همه ترکیب‌ها معتبر.
- گشتن بدون ثبت‌نام ممکن است.
- دادهٔ واقعی با provenance؛ بدون جعل.
- hard constraints هرگز نقض نمی‌شوند؛ پیشنهاد توضیح‌پذیر.
- Private هرگز نشت نمی‌کند.
- پرداخت فقط با تأیید سمت سرور؛ بدون overselling؛ idempotent.
- AI state را تغییر نمی‌دهد؛ fallback قطعی دارد.
- social opt-in و دوطرفه.
- موبایل/RTL/a11y/شبکهٔ ضعیف اولویت‌اند.
- بدون وابستگی حیاتی به API خارجی.
- لوگو محافظت‌شده؛ برندبوک واقعی مرجع است.

---

## ۶. قدم بعدی

پس از تأیید: **R1 Foundation** به‌صورت vertical slice (سند ۰۹ §3).
