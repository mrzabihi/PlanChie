# ۰۸ — ثبت ریسک (Risk Register)

> **R0 Blueprint · PlanChie?**
> نسخه ۱.۰ — ۲۰۲۶-۱۱-۲۹ · وضعیت: **در انتظار تأیید**
> مرجع: `PROJECT_KNOWLEDGE.md` §28

**مقیاس:** احتمال (L/M/H) × اثر (L/M/H) → اولویت (P1 بحرانی / P2 بالا / P3 متوسط).

---

## ۱. ریسک‌های محصول و اعتماد

| # | ریسک | احتمال | اثر | اولویت | کنترل | مالک | Gate |
|---|---|---|---|---|---|---|---|
| R1 | Overselling (فروش بیش از ظرفیت) | M | H | **P1** | atomic capacity hold + concurrency test | backend/DB | R4/R5 |
| R2 | پرداخت موفق، عضویت ناموفق | M | H | **P1** | reconciliation queue + alert | backend/infra | R5 |
| R3 | جعل پرداخت با redirect | M | H | **P1** | server-side verify فقط | backend | R5 |
| R4 | افشای Plan خصوصی | M | H | **P1** | scoped token + object authz + noindex | backend/frontend | R4 |
| R5 | اشتباه QR دعوت و بلیت | L | H | **P1** | purpose-specific credential | backend | R4/R5 |
| R6 | اطلاعات غلط Host (زمان/قیمت/مکان) | H | M | **P2** | provenance + report + recheck | PM/curator | R2 |
| R7 | پیشنهاد نامرتبط | H | M | **P2** | hard filters + evaluation | rec | R3 |
| R8 | Cold start (عرضه کم) | H | M | **P2** | context + curated supply | growth/curator | R3 |
| R9 | Popularity bias | M | M | P3 | re-ranking + exposure audit | rec | R3+ |
| R10 | Social ناخواسته | M | H | **P1** | opt-in + mutual consent | backend | R7 |
| R11 | رویداد ناایمن | L | H | **P1** | disclosure + report + host policy | trust/safety | R6 |
| R12 | لغو و refund نادرست | M | H | **P1** | state machine + ledger | backend | R5 |
| R13 | اینترنت ضعیف در محل | H | M | **P2** | offline check-in design + door test | infra/QA | R6 |
| R14 | Abuse در Live | M | H | P2 | moderation + emergency controls | trust/safety | R10 |
| R15 | هزینهٔ streaming | M | M | P3 | capacity tiers + provider review | infra | R10 |
| R16 | AI hallucination | M | H | **P1** | evidence validation + fallback | AI/backend | R6+ |
| R17 | وابستگی به provider | M | M | **P2** | adapters + portability | infra | همه |
| R18 | Scope creep | H | M | **P2** | release gates + non-goals | PM/CTO | همه |

---

## ۲. ریسک‌های فنی و اجرایی

| # | ریسک | کنترل | Gate |
|---|---|---|---|
| T1 | Stack decision به تعویق بیفتد | ADR-0001 با deadline | R1 |
| T2 | Migration ناایمن روی دادهٔ زنده | lock timeout + concurrent index + expand/contract | R1+ |
| T3 | نبود تست race | concurrency harness در R4/R5؛ **۹ race الزامی** (پایین) | R4/R5 |
| T4 | Performance از بودجه عبور کند | اندازه‌گیری روی دستگاه واقعی در هر release | همه |
| T5 | Accessibility ناقص | a11y در DoD + audit | همه |
| T6 | RTL نادرست | logical properties + test matrix | R1 |
| T7 | نبود observability | metrics/alerts از R1 | R1 |
| T8 | Secrets در repo | secret scanning + env | R1 |

### ۹ race الزامی (concurrency harness)
| # | race | Release | Gherkin |
|---|---|---|---|
| RC1 | آخرین صندلی | R4 | JOIN-003 |
| RC2 | webhook تکراری | R5 | PAY-004 |
| RC3 | revoke دعوت | R4 | INV-005 |
| RC4 | حداکثر استفادهٔ دعوت | R4 | INV-006 |
| RC5 | revoke هم‌زمان با join | R4 | INV-007 |
| RC6 | پرداخت بعد از انقضای hold | R5 | PAY-005 |
| RC7 | لغو Plan وسط checkout | R5 | PAY-006 |
| RC8 | اسکن تکراری از دو دستگاه | R6 | CHECK-005 |
| RC9 | double-submit ساخت/انتشار | R2 | CREATE-009 |

---

## ۳. ریسک‌های حقوقی و حریم خصوصی

| # | ریسک | کنترل | Gate |
|---|---|---|---|
| L1 | Retention/حذف حساب مبهم | سیاست مکتوب + تأیید حقوقی | R1 |
| L2 | حقوق تصویر | MediaAsset.rights_status + review | R2 |
| L3 | Data residency | تصمیم hosting | R1 |
| L4 | پرداخت غیرقانونی/محدود | بررسی provider + legal | R5 |
| L5 | استنباط ویژگی حساس | ممنوعیت صریح + review | همه |

---

## ۴. معیار موفقیت این سند

- [ ] هر ریسک P1 یک کنترل و یک Gate دارد.
- [ ] هر ریسک یک مالک دارد.
- [ ] هیچ ریسک P1 بدون تست مرتبط نیست.
- [ ] ریسک‌های حقوقی به تصمیم مالک ارجاع شده‌اند.

---

## ۵. سؤالات باز

| # | سؤال | اثر |
|---|---|---|
| Q1 | روش تأیید تکمیل (ضدتقلب) چیست؟ | North Star |
| Q2 | سیاست retention نهایی؟ | L1 |
| Q3 | provider پرداخت مجاز؟ | L4/R3 |
