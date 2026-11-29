# ۰۹ — نقشهٔ تحویل (Delivery Plan)

> **R0 Blueprint · PlanChie?**
> نسخه ۱.۰ — ۲۰۲۶-۱۱-۲۹ · وضعیت: **در انتظار تأیید**
> مرجع: `PROJECT_KNOWLEDGE.md` §24

---

## ۱. اصل تحویل

- **هر Release یک vertical slice end-to-end** است: قابل استفاده، تست‌شده، demoable.
- **هیچ Release بدون Gate پاس‌شده شروع نمی‌شود.**
- **هر فاز با گزارش** (هدف، تصمیم، فایل‌ها، migration، تست، acceptance، ریسک، demo) بسته می‌شود.
- **هیچ هزینه/انتشار/تغییر مخرب بدون تأیید مالک.**

---

## ۲. Release Gates

### R0 — Discovery & Blueprint ✅ (این سند)
**خروجی:** این ۹ سند + ADRها + تأیید مالک.
**Gate:** مالک محصول Blueprint را تأیید کند.

### R1 — Foundation
**دامنه:** Identity/Guest، پروفایل، design system RTL، ناوبری، Plan domain پایه، admin/audit، CI/test/security، PWA shell.
**Gate:** یک کاربر ثبت‌نام کند، پروفایل ببیند، Plan خالی بسازد؛ تست‌ها سبز؛ a11y پایه؛ observability فعال.
**پیش‌نیاز:** ADR-0001 (stack)، ADR-0002 (DB)، ADR-0003 (auth).

### R2 — Create & Publish Onsite
**دامنه:** wizard ۸ مرحله، schedule/location/capacity، Public/Private، **Free publish**، preview/publish/draft، Host dashboard پایه، report پایه.
**Gate:** یک میزبان Plan معتبر **رایگان** حضوری منتشر کند؛ همهٔ ۱۲ ترکیب ابعاد تست شود؛ Private در search نباشد؛ **double-submit publish (RC9)** پاس.
**محدودیت:** Plan **Paid** تا R5 فقط Draft/preview است — CTA خرید تا R5 مخفی می‌ماند (بدون دکمهٔ مرده).

### R3 — Discover & Recommendation Baseline
**دامنه:** search فارسی، browse، location/manual، filters، rule-based recommendation، explanation، analytics/golden set، Home، Magazine پایه.
**Gate:** یک مهمان بدون حساب Plan مرتبط پیدا کند و توضیح «چرا» ببیند؛ hard-constraint violation = صفر.

### R4 — Join & Private Invitation
**دامنه:** free join، approval، invite link/QR، private access (InviteSession)، capacity concurrency، membership، guest vote (rate-limited).
**Gate:** Public و Private Free end-to-end؛ last-seat race (RC1) پاس؛ **revoke (RC3)** پاس؛ **invitation max-use race (RC4)** پاس؛ **revoke-concurrent-with-join (RC5)** پاس؛ **VIEW_ONLY access** پاس.

### R5 — Paid Join & Ticketing
**دامنه:** order/hold، price tiers، payment adapter، webhook، ticket، refund/cancel، reconciliation، **Paid publish فعال می‌شود**.
**Gate:** تست پول واقعی (sandbox)، duplicate webhook (RC2)، **payment-after-hold-expiry (RC6)**، **cancel-during-checkout (RC7)**، refund، reconciliation پاس.

### R6 — Event Operations
**دامنه:** notifications، host comms، check-in (آنلاین + آفلاین، **رایگان و پولی**)، attendance، report، completion/feedback.
**Gate:** یک رویداد واقعی از ایجاد تا check-in و تکمیل و بازخورد؛ **check-in رایگان (بدون ticket)** پاس؛ **door test آفلاین با signed credential** پاس؛ **duplicate scan از دو دستگاه (RC8)** پاس.

### R7 — Taste & Social
**دامنه:** feedback، taste controls، consent، social discovery، mutual connection، block/report.
**Gate:** personalization و social با privacy-safe؛ consent قابل اثبات.

### R8 — Organizer & Supply Scale
**دامنه:** Organization، staff roles، verification، curator، trust ops، reporting.
**Gate:** عملیات چند برگزارکننده.

### R9 — Online Plans Baseline
**دامنه:** Online Plan، secure access، scheduled sessions، attendance، moderation/report.
**Gate:** تجربهٔ آنلاین زمان‌دار امن.

### R10 — Live Interactive Beta
**دامنه:** broadcaster، viewer، moderator، media provider، playback token، reaction/chat، reconnect، safety، recording، load/abuse.
**Gate:** beta محدود با runbook.

---

## ۳. R1 — تعریف دقیق Vertical Slice

**هدف:** «پایهٔ قابل تست و قابل demo.»

| # | کار | مالک | خروجی |
|---|---|---|---|
| 1 | ADR-0001 stack + scaffold | CTO | repo + build |
| 2 | ADR-0002 DB + migration runner | DB | schema پایه |
| 3 | ADR-0003 auth | backend | register/login/session |
| 4 | Design tokens (brandbook) + RTL shell | frontend/design | tokens + layout |
| 5 | PWA shell + offline fallback | frontend | manifest + SW |
| 6 | Plan domain پایه (create draft) | backend | use-case |
| 7 | Profile + My Plans (empty) | frontend | صفحه |
| 8 | Audit log + admin پایه | backend | audit |
| 9 | CI + test harness + secret scan | infra | pipeline |
| 10 | Observability پایه | infra | metrics/logs |

**Gate R1:** demo ثبت‌نام → پروفایل → ساخت Plan خالی؛ تست‌ها سبز؛ LCP/CLS اندازه‌گیری‌شده؛ a11y پایه.

---

## ۴. ترتیب و موازی‌سازی

```
R0 ──► R1 ──► R2 ──► R3 ──► R4 ──► R5 ──► R6 ──► R7 ──► R8 ──► R9 ──► R10
                │      │
                └──────┴─ (R2 و R3 می‌توانند بخشی موازی باشند پس از R1)
```

- **R2 و R3:** پس از R1، بخش‌هایی موازی‌اند (Create vs Discover) اما R3 به Plan منتشرشده از R2 وابسته است.
- **R4:** به R2 (Plan) و R3 (کشف) وابسته.
- **R5:** به R4 (membership) وابسته.
- **R6:** به R5 (ticket) وابسته.

---

## ۵. Definition of Done هر Release

- [ ] همهٔ acceptance criteria پاس.
- [ ] تست خودکار (unit/integration/E2E) شامل failure/race.
- [ ] authorization تست‌شده.
- [ ] همهٔ حالت‌های UI (loading/empty/error/offline/denied).
- [ ] accessibility (WCAG 2.2 AA) و RTL.
- [ ] performance در بودجه.
- [ ] analytics events.
- [ ] بدون leak (token/secret/private).
- [ ] observability + alert.
- [ ] migration + rollback.
- [ ] demo + تأیید مالک.

---

## ۶. معیار موفقیت این سند

- [ ] هر Release یک Gate با شرط پاس صریح دارد.
- [ ] R1 به کارهای قابل اجرا شکسته شده است.
- [ ] ترتیب و وابستگی‌ها روشن است.
- [ ] DoD با non-negotiables سازگار است.

---

## ۷. سؤالات باز

| # | سؤال | اثر |
|---|---|---|
| Q1 | تخمین زمانی هر Release؟ | planning |
| Q2 | تیم/نقش‌ها؟ | تخصیص |
| Q3 | R2 و R3 موازی یا سری؟ | sequencing |
