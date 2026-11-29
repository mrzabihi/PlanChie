# ۰۶ — نقشهٔ داستان (Story Map)

> **R0 Blueprint · PlanChie?**
> نسخه ۱.۰ — ۲۰۲۶-۱۱-۲۹ · وضعیت: **در انتظار تأیید**
> مرجع: `PROJECT_KNOWLEDGE.md` §9، §24، و ۲۱ Epic در Gherkin Blueprint

---

## ۱. ستون فقرات (Backbone)

```
Guest می‌گردد ─► Plan را می‌بیند ─► تصمیم می‌گیرد ─► می‌سازد/می‌پیوندد ─► دعوت می‌کند ─► حضور ─► بازخورد ─► پیشنهاد بهتر
```

---

## ۲. نگاشت Epic → Release

| Epic | دامنه | Story IDs | Release |
|---|---|---|---|
| 01 Identity & Access | Guest، ورود، حساب | AUTH-001..006 | **R1** |
| 02 Taste Seed | onboarding، علایق | TASTE-001..006 | R7 (seed در R1) |
| 03 Discover & Search | جستجو/فیلتر/Worlds | DISC-001..008 | **R3** |
| 04 Recommendation | pipeline، توضیح | REC-001..011 | **R3** (baseline) |
| 05 Plan Detail | تصمیم | DETAIL-001..007 | **R2** |
| 06 Create Plan | wizard ۸ مرحله | CREATE-001..012 | **R2** |
| 07 Invitation | لینک/QR | INV-001..009 | **R4** |
| 08 Free Join | عضویت رایگان | JOIN-001..009 | **R4** |
| 09 Paid Join | order/payment/ticket | PAY-001..009 | **R5** |
| 10 Host Dashboard | مدیریت | HOST-001..009 | **R2** (پایه) → R6 |
| 11 Check-in | حضور | CHECK-001..007 | **R6** |
| 12 Cancel/Reschedule | لغو/refund | CANCEL-001..006 | R5/R6 |
| 13 Notifications | اطلاع‌رسانی | NOTIF-001..006 | R6 |
| 14 Social | affinity/connection | SOC-001..008 | R7 |
| 15 Profile & My Plans | حساب | PROFILE-001..007 | **R1** |
| 16 Memory & Feedback | خاطره/سلیقه | MEM-001..007 | R7 |
| 17 Organizer | سازمان | ORG-001..006 | R8 |
| 18 Trust & Safety | گزارش/moderation | SAFE-001..007 | R2 (پایه) → R6 |
| 19 Magazine | محتوا | MAG-001..006 | **R3** |
| 20 Support | پشتیبانی | SUP-001..005 | R8 |
| 21 Online/Live | آنلاین | LIVE-001..012 | R9/R10 |

---

## ۳. برش MVP (Vertical Slices)

### Slice 1 — R1 Foundation
> «یک کاربر می‌تواند ثبت‌نام کند، پروفایل ببیند، و یک Plan خالی بسازد.»

AUTH-001..003 · PROFILE-001..002 · Plan domain پایه · design system RTL · CI/test

### Slice 2 — R2 Create & Publish
> «یک میزبان می‌تواند Plan حضوری **رایگان**، Public/Private بسازد و منتشر کند؛ Plan پولی را به‌صورت Draft می‌سازد.»

CREATE-001..012 · DETAIL-001..003 · HOST-001..003 · SAFE-001 (report پایه)

> **Paid publish تا R5 غیرفعال است** — Plan پولی در R2 فقط Draft/preview است و CTA خرید ندارد.

### Slice 3 — R3 Discover & Recommend
> «یک مهمان بدون حساب می‌تواند Plan مرتبط پیدا کند و بفهمد چرا پیشنهاد شده.»

DISC-001..008 · REC-001..006 (baseline rule-based) · MAG-001..003 · Home

### Slice 4 — R4 Join & Invite
> «یک مهمان با لینک دعوت بدون نصب اپ به Plan خصوصی می‌پیوندد.»

INV-001..009 · JOIN-001..009 · capacity concurrency · guest vote

### Slice 5 — R5 Paid
> «یک کاربر بلیت می‌خرد، پرداخت سمت سرور تأیید می‌شود، بلیت صادر می‌شود.»

PAY-001..009 · CANCEL-001..003 · reconciliation

### Slice 6 — R6 Event Ops
> «یک رویداد واقعی از ساخت تا check-in و تکمیل و بازخورد اجرا می‌شود.»

CHECK-001..007 · NOTIF-001..006 · HOST-004..009 · attendance

---

## ۴. نمونهٔ Gherkin برای داستان‌های P0

### JOIN-003 — آخرین صندلی (race)
```gherkin
Feature: ظرفیت هرگز بیش از حد پر نمی‌شود
  Rule: آخرین صندلی فقط به یک نفر داده می‌شود

  Scenario: دو کاربر هم‌زمان برای آخرین صندلی join می‌کنند
    Given یک Plan با ظرفیت ۱ و یک صندلی خالی
    And دو کاربر احراز هویت‌شده A و B
    When A و B هم‌زمان درخواست join می‌فرستند
    Then دقیقاً یکی از آن‌ها membership_confirmed می‌گیرد
    And دیگری پیام «ظرفیت تکمیل شده» می‌گیرد
    And تعداد اعضای فعال Plan برابر ۱ است
```

### PAY-004 — webhook تکراری
```gherkin
Feature: پرداخت idempotent است
  Rule: یک پرداخت فقط یک‌بار fulfill می‌شود

  Scenario: webhook موفق دو بار می‌رسد
    Given یک Order در وضعیت AwaitingPayment
    When webhook معتبر با همان provider_reference دو بار دریافت می‌شود
    Then فقط یک Payment با وضعیت Verified ثبت می‌شود
    And فقط یک Ticket صادر می‌شود
    And هیچ خطای کاربری رخ نمی‌دهد
```

### INV-005 — دعوت باطل‌شده
```gherkin
Feature: دعوت باطل‌شده قابل استفاده نیست
  Rule: revoke فوری اثر می‌کند

  Scenario: مهمان لینک باطل‌شده را باز می‌کند
    Given یک Invitation که توسط Host revoke شده
    When مهمان لینک را باز می‌کند
    Then صفحهٔ «این دعوت معتبر نیست» نمایش داده می‌شود
    And هیچ داده‌ای از Plan خصوصی افشا نمی‌شود
```

### DETAIL-002 — Private leak
```gherkin
Feature: Plan خصوصی در جستجو ظاهر نمی‌شود
  Rule: Private هرگز در search/sitemap/preview نیست

  Scenario: جستجوی عنوان یک Plan خصوصی
    Given یک Plan با visibility=private و عنوان «شب موسیقی»
    When یک مهمان «شب موسیقی» را جستجو می‌کند
    Then آن Plan در نتایج نیست
    And در sitemap نیست
    And در autocomplete نیست
```

### CREATE-008 — ترکیب ابعاد (همهٔ ۱۲ ترکیب)
```gherkin
Feature: همهٔ ترکیب ابعاد Plan معتبرند
  Rule: هیچ ترکیبی از visibility × price × join ممنوع نیست

  Scenario Outline: ساخت Plan با ترکیب ابعاد
    Given میزبان وارد شده
    When Plan با visibility=<vis>، price=<price>، join=<join> می‌سازد
    Then Plan با همان ابعاد ذخیره می‌شود
    And رفتار join مطابق <join> است
    And CTA صفحهٔ Plan مطابق <price> و <join> است

    Examples:  # 2 × 2 × 3 = 12 ترکیب
      | vis     | price | join        |
      | public  | free  | open        |
      | public  | free  | approval    |
      | public  | free  | invite_only |
      | public  | paid  | open        |
      | public  | paid  | approval    |
      | public  | paid  | invite_only |
      | private | free  | open        |
      | private | free  | approval    |
      | private | free  | invite_only |
      | private | paid  | open        |
      | private | paid  | approval    |
      | private | paid  | invite_only |
```

> **توجه:** `private + open` یعنی Plan خصوصی است (در search نیست) اما هر کسی که لینک را دارد
> می‌تواند join کند — این معتبر است و باید تست شود.

### CHECK-004 — check-in رایگان (بدون ticket)
```gherkin
Feature: Plan رایگان هم check-in دارد
  Rule: check-in به membership وصل است، نه فقط ticket

  Scenario: شرکت‌کنندهٔ Plan رایگان check-in می‌شود
    Given یک Plan رایگان با یک عضو Confirmed
    And آن عضو هیچ Ticket ندارد
    When staff او را check-in می‌کند
    Then CheckIn با membership_id ثبت می‌شود
    And ticket_id آن null است
    And وضعیت عضو CheckedIn می‌شود
```

### INV-006 — race حداکثر استفاده
```gherkin
Feature: Invitation از max_uses فراتر نمی‌رود
  Rule: آخرین استفاده فقط به یک نفر می‌رسد

  Scenario: دو مهمان هم‌زمان آخرین استفادهٔ دعوت را مصرف می‌کنند
    Given یک Invitation با max_uses=1 و uses_count=0
    When دو مهمان هم‌زمان accept می‌کنند
    Then دقیقاً یکی موفق می‌شود
    And دیگری «دعوت مصرف شده» می‌گیرد
    And uses_count برابر ۱ است
```

### INV-007 — revoke هم‌زمان با join
```gherkin
Feature: revoke فوری اثر می‌کند حتی وسط join
  Rule: هیچ membership از دعوت باطل‌شده ساخته نمی‌شود

  Scenario: Host دعوت را هم‌زمان با accept مهمان revoke می‌کند
    Given یک Invitation فعال
    When Host revoke می‌کند و مهمان هم‌زمان accept می‌کند
    Then یا membership ساخته می‌شود و revoke بعد از آن اثر ندارد،
      یا revoke اول اعمال می‌شود و accept رد می‌شود
    And هیچ حالت میانی (membership از دعوت باطل) وجود ندارد
```

### PAY-005 — پرداخت موفق بعد از انقضای hold
```gherkin
Feature: پرداخت دیرهنگام ظرفیت را نمی‌شکند
  Rule: hold منقضی = ظرفیت آزاد؛ پرداخت دیرهنگام → reconciliation

  Scenario: webhook بعد از انقضای hold می‌رسد
    Given یک Order که hold آن منقضی شده و ظرفیت به دیگری داده شده
    When webhook موفق برای آن Order می‌رسد
    Then Order به ReconciliationRequired می‌رود
    And هیچ overselling رخ نمی‌دهد
    And کاربر پیام شفاف + مسیر refund می‌گیرد
```

### PAY-006 — لغو Plan وسط checkout
```gherkin
Feature: لغو Plan وسط پرداخت امن است
  Rule: پرداخت برای Plan لغوشده fulfill نمی‌شود

  Scenario: Host Plan را وسط checkout لغو می‌کند
    Given یک Order در AwaitingPayment
    When Host Plan را cancel می‌کند و سپس webhook موفق می‌رسد
    Then Order به ReconciliationRequired/Refunded می‌رود
    And هیچ Ticket صادر نمی‌شود
```

### CHECK-005 — اسکن تکراری از دو دستگاه
```gherkin
Feature: یک بلیت فقط یک‌بار check-in می‌شود
  Rule: اسکن دوم duplicate flag می‌گیرد

  Scenario: دو staff هم‌زمان یک بلیت را اسکن می‌کنند
    Given یک Ticket در وضعیت Issued
    When دو دستگاه هم‌زمان اسکن می‌کنند
    Then فقط یک CheckIn معتبر ثبت می‌شود
    And دومی duplicate_flag می‌گیرد
    And وضعیت Ticket یک‌بار CheckedIn می‌شود
```

### CREATE-009 — double-submit ساخت/انتشار
```gherkin
Feature: ساخت و انتشار idempotent است
  Rule: دو کلیک = یک Plan

  Scenario: Host دکمهٔ publish را دو بار می‌زند
    Given یک Plan در Draft
    When دو درخواست publish هم‌زمان می‌رسد
    Then فقط یک Plan منتشر می‌شود
    And published_at یک‌بار ثبت می‌شود
    And هیچ Plan تکراری ساخته نمی‌شود
```

### INV-008 — VIEW_ONLY بعد از پذیرش
```gherkin
Feature: دعوت VIEW_ONLY دسترسی scoped می‌دهد
  Rule: دسترسی از InviteSession می‌آید، نه UUID

  Scenario: مهمان VIEW_ONLY بعد از پذیرش Plan خصوصی را می‌بیند
    Given یک Plan خصوصی و یک Invitation با scope=VIEW_ONLY
    When مهمان لینک را باز و می‌پذیرد
    Then InviteSession mint می‌شود
    And /plan/{id} برای او قابل مشاهده است
    But آدرس دقیق و لیست اعضا برای او مخفی است
    And بدون InviteSession همان URL ۴۰۴/۴۰۳ می‌دهد
```

---

## ۵. Definition of Ready / Done

**DoR:** داستان INVEST است؛ acceptance criteria Gherkin دارد؛ permissions مشخص؛ data entities مشخص؛ edge cases فهرست شده؛ وابستگی‌ها روشن.

**DoD:** acceptance پاس؛ تست خودکار (شامل failure/race)؛ authorization تست؛ همهٔ حالت‌های UI؛ accessibility؛ analytics event؛ بدون leak؛ docs؛ observability؛ demo و تأیید مالک.

---

## ۶. معیار موفقیت این سند

- [ ] هر Epic به Release نگاشت شده است.
- [ ] هر Slice یک ارزش end-to-end قابل demo دارد.
- [ ] داستان‌های P0 Gherkin با failure/race دارند.
- [ ] DoR/DoD روشن و قابل بررسی است.

---

## ۷. سؤالات باز

| # | سؤال | اثر |
|---|---|---|
| Q1 | ترتیب دقیق داستان‌های R2؟ | sprint planning |
| Q2 | کدام داستان‌ها P0 vs P1؟ | scope |
| Q3 | آیا R3 قبل از R2 کامل می‌شود یا موازی؟ | sequencing |
