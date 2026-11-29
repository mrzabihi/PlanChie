# ۰۵ — ماشین‌های حالت (State Machines)

> **R0 Blueprint · PlanChie?**
> نسخه ۱.۰ — ۲۰۲۶-۱۱-۲۹ · وضعیت: **در انتظار تأیید**
> مرجع: `PROJECT_KNOWLEDGE.md` §7، §9، §14

> **قاعده:** هر گذار غیرمجاز باید **رد شود**، نه بی‌صدا اصلاح. هر گذار حساس audit می‌شود.
> Membership state و Attendance state **جدا** هستند.

---

## ۱. Plan

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> PendingReview : submit (اگر review لازم)
    Draft --> Published : publish (اگر review لازم نیست)
    PendingReview --> Published : reviewer approves
    PendingReview --> Draft : reviewer rejects
    Published --> Full : capacity reached
    Full --> Published : capacity increased
    Published --> InProgress : starts_at reached
    Full --> InProgress : starts_at reached
    InProgress --> Completed : ends_at + host completes
    Published --> Cancelled : host/admin cancels
    Full --> Cancelled : host/admin cancels
    InProgress --> Cancelled : safety stop
    Completed --> Archived : retention
    Cancelled --> Archived : retention
    Draft --> Archived : abandoned
```

> **تصمیم باز (D11):** آیا Planهای Host نیازمند بررسی تحریریه‌اند؟ non-negotiable #17 می‌گوید
> «انتشار خودکار محتوای برگزارکننده ممنوع؛ انتشار بعد از بررسی». اگر این به Planها هم تعمیم یابد،
> مسیر `Draft → PendingReview → Published` اجباری است. اگر فقط به محتوای Creator محدود باشد،
> `Draft → Published` مستقیم مجاز است. **این تصمیم باید قبل از R2 گرفته شود.**

| از | به | شرط | actor | اثر |
|---|---|---|---|---|
| Draft | PendingReview | submit برای بررسی | Host | در صف بررسی |
| PendingReview | Published | تأیید reviewer | Curator | `published_at`، ایندکس |
| PendingReview | Draft | رد با دلیل | Curator | اطلاع به Host |
| Draft | Published | validation پاس (اگر review لازم نیست) | Host | `published_at`، ایندکس در search |
| Published | Full | capacity پر شد | سیستم | CTA join غیرفعال |
| Full | Published | capacity افزایش یافت | Host | باز شدن join |
| Published/Full | InProgress | `starts_at` رسید | سیستم | join بسته |
| InProgress | Completed | `ends_at` + تکمیل | Host/سیستم | باز شدن feedback |
| Published/Full/InProgress | Cancelled | لغو | Host/Admin | اطلاع به اعضا، refund path |
| Completed/Cancelled | Archived | retention | سیستم | حذف از فهرست‌ها |

**ممنوع:** Draft → Full، Cancelled → Published، Completed → Published، Archived → هر چیز.

---

## ۲. Membership

```mermaid
stateDiagram-v2
    [*] --> Requested : join با approval
    [*] --> Confirmed : join open / invitation
    Requested --> Approved : host approves
    Requested --> Rejected : host rejects
    Requested --> Withdrawn : user withdraws
    Requested --> Expired : timeout
    Approved --> Confirmed : payment verified (اگر paid) / فوری (اگر free)
    Confirmed --> CheckedIn : check-in
    CheckedIn --> Attended : attendance verified
    Confirmed --> Cancelled : user/host cancels
    Confirmed --> Refunded : refund
    Confirmed --> NoShow : رویداد گذشت بدون check-in
```

| از | به | شرط | اثر |
|---|---|---|---|
| — | Requested | join_policy=approval | در انتظار Host |
| — | Confirmed | join_policy=open و free | فوری |
| — | Confirmed | invitation معتبر + (free یا payment verified) | |
| Requested | Approved | Host تأیید | آمادهٔ پرداخت اگر paid |
| Approved | Confirmed | payment verified (paid)، comped با دلیل+audit، یا فوری (free) | **بدون payment معتبر یا comped، paid هرگز Confirmed نمی‌شود** |
| Confirmed | CheckedIn | membership معتبر + scan (ticket برای پولی، بدون ticket برای رایگان) | attendance |
| CheckedIn | Attended | تأیید تکمیل | North Star |
| Confirmed | NoShow | رویداد گذشت | متریک |

**ممنوع:** Requested → CheckedIn، Rejected → Confirmed، Cancelled → Confirmed (باید join جدید).

---

## ۳. JoinRequest

```mermaid
stateDiagram-v2
    [*] --> Pending
    Pending --> Approved
    Pending --> Rejected
    Pending --> Withdrawn
    Pending --> Expired
```

---

## ۴. Invitation

```mermaid
stateDiagram-v2
    [*] --> Active
    Active --> Expired : expires_at
    Active --> Revoked : host revokes
    Active --> Exhausted : uses_count = max_uses
```

| از | به | شرط |
|---|---|---|
| Active | Expired | زمان گذشت |
| Active | Revoked | Host/Admin |
| Active | Exhausted | آخرین استفاده |

**ممنوع:** Expired/Revoked/Exhausted → Active (باید Invitation جدید).

---

## ۵. Order

```mermaid
stateDiagram-v2
    [*] --> Created
    Created --> Held : capacity hold
    Held --> AwaitingPayment : initiate payment
    AwaitingPayment --> Paid : webhook verified
    Paid --> Fulfilled : membership + ticket
    Held --> Expired : hold timeout
    AwaitingPayment --> Expired : payment timeout
    AwaitingPayment --> Failed : payment failed
    Created --> Cancelled : user cancels
    Held --> Cancelled : user cancels
    AwaitingPayment --> ReconciliationRequired : payment received but not fulfilled
    ReconciliationRequired --> Fulfilled : reconcile
    ReconciliationRequired --> Refunded : reconcile → refund
    Paid --> Refunded : plan cancelled before fulfill
    Fulfilled --> Refunded : full refund
    Fulfilled --> PartiallyRefunded : partial refund
```

| از | به | شرط | نکته |
|---|---|---|---|
| Created | Held | ظرفیت موجود | atomic |
| Held | AwaitingPayment | شروع پرداخت | hold_expires_at |
| AwaitingPayment | Paid | webhook معتبر (signature+amount+currency) | **idempotent** |
| Paid | Fulfilled | membership + ticket ساخته شد | atomic |
| AwaitingPayment | ReconciliationRequired | پرداخت موفق ولی fulfill نشد | **recovery queue** |
| Held/AwaitingPayment | Expired | timeout | آزادسازی ظرفیت |
| Paid | Refunded | Plan لغو شد قبل از fulfill | ledger + audit |
| Fulfilled | Refunded / PartiallyRefunded | refund | ledger + audit |

**ممنوع:** Paid → Expired، Fulfilled → AwaitingPayment، هر گذار بدون idempotency.

---

## ۶. Payment

```mermaid
stateDiagram-v2
    [*] --> Pending
    Pending --> Verified : server-side verify
    Verified --> PartiallyRefunded : partial refund
    Verified --> Refunded : full refund
    Pending --> Failed
    Pending --> Expired
    Pending --> Cancelled
    Verified --> Disputed : chargeback
```

> **Verified فقط از webhook معتبر سمت سرور.** redirect مرورگر هرگز Verified نمی‌سازد.

---

## ۷. Ticket

```mermaid
stateDiagram-v2
    [*] --> Issued
    Issued --> CheckedIn : valid scan
    Issued --> Cancelled : plan cancelled
    Issued --> Refunded : refund
    Issued --> Revoked : host/admin revoke
```

**ممنوع:** CheckedIn → Issued (duplicate scan باید رد شود، نه reset).

> **Plan رایگان Ticket ندارد.** Check-in مسیر رایگان مستقیماً روی `PlanMembership` انجام می‌شود
> (`Confirmed → CheckedIn`). Ticket فقط برای Plan پولی صادر می‌شود.

### Check-in آفلاین (R6)
```
1. قبل رویداد: GET /plans/{id}/check-in-snapshot → guest list + signed credentials
2. دستگاه مجاز (DeviceAuthorization) کلید عمومی Ed25519 دارد
3. اسکن آفلاین: verify signed_credential با public key → valid/duplicate/invalid
4. ثبت محلی scan log (device_id, timestamp, credential ref)
5. بعد از sync: ارسال batch → server reconcile → duplicate flag برای چند دستگاه
6. server secret هرگز روی دستگاه نیست
```

---

## ۸. OnlineSession (آینده — R9/R10)

```mermaid
stateDiagram-v2
    [*] --> Scheduled
    Scheduled --> Starting
    Starting --> Live
    Live --> Paused
    Paused --> Live
    Live --> Reconnecting
    Reconnecting --> Live
    Live --> Ended
    Scheduled --> Cancelled
    Live --> SafetyStopped
```

---

## ۹. جدول گذارهای حساس و audit

| گذار | audit؟ | اطلاع‌رسانی؟ | idempotent؟ |
|---|---|---|---|
| Plan publish | ✅ | — | ✅ |
| Plan cancel | ✅ | ✅ به اعضا | ✅ |
| Membership confirm | ✅ | ✅ | ✅ |
| Payment verify | ✅ | ✅ | ✅ |
| Refund | ✅ | ✅ | ✅ |
| Ticket issue/revoke | ✅ | ✅ | ✅ |
| Check-in | ✅ | — | ✅ (duplicate flag) |
| Invitation revoke | ✅ | — | ✅ |
| Role change (co-host) | ✅ | ✅ | ✅ |

---

## ۱۰. معیار موفقیت این سند

- [ ] هر موجودیت حالت‌دار یک نمودار و جدول گذار دارد.
- [ ] هر گذار غیرمجاز صریحاً ممنوع شده است.
- [ ] گذارهای حساس audit/idempotency/notification دارند.
- [ ] Membership و Attendance جدا هستند.
- [ ] مسیر recovery برای پرداخت موفق بدون fulfill وجود دارد.

---

## ۱۱. سؤالات باز

| # | سؤال | اثر |
|---|---|---|
| Q1 | Waitlist حالت مستقل است یا زیرمجموعهٔ Full؟ | state model |
| Q2 | Hold duration چقدر؟ | Order expiry |
| Q3 | No-show خودکار پس از چند ساعت؟ | attendance |
| Q4 | Recurring Plan یک Plan با چند Schedule است یا چند Plan؟ | state model |
