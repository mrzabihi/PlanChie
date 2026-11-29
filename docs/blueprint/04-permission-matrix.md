# ۰۴ — ماتریس مجوز (Permission Matrix)

> **R0 Blueprint · PlanChie?**
> نسخه ۱.۰ — ۲۰۲۶-۱۱-۲۹ · وضعیت: **در انتظار تأیید**
> مرجع: `PROJECT_KNOWLEDGE.md` §8، §13، §14

> **قاعدهٔ بنیادین:** مجوز **per-Plan** است، نه global. یک کاربر می‌تواند در Plan A شرکت‌کننده و
> در Plan B میزبان باشد. نقش global هرگز جای نقش scoped را نمی‌گیرد.
> **مخفی‌کردن دکمه در UI امنیت نیست.** هر endpoint و server action باید object-level authz داشته باشد.

---

## ۱. بازیگران (Actors)

| Actor | دامنه | توضیح |
|---|---|---|
| **Guest** | global | بدون حساب؛ مشاهدهٔ Public، رأی/زمان با لینک محدود |
| **Member** | global | حساب دارد؛ می‌تواند Plan بسازد/Join کند |
| **Participant** | per-Plan | عضو یک Plan خاص |
| **Host** | per-Plan | سازنده/مالک Plan |
| **Co-host** | per-Plan | دسترسی محدود با grant صریح |
| **Staff** | per-Plan | عملیات check-in و پشتیبانی رویداد |
| **Moderator** | global | رسیدگی به گزارش/رفتار |
| **Organizer** | global | برگزارکنندهٔ حرفه‌ای (R8) |
| **Curator/Editorial** | global | بررسی داده/محتوا |
| **Support Agent** | global | دسترسی حداقلی پشتیبانی |
| **Platform Admin** | global | عملیات حساس با audit |
| **External** | — | Payment/SMS/Map/Media از طریق adapter |

---

## ۲. ماتریس منابع × اقدامات

### 2.1 Plan

| اقدام | Guest | Participant | Host | Co-host | Moderator | Admin |
|---|---|---|---|---|---|---|
| مشاهدهٔ Public Plan | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| مشاهدهٔ Private Plan | فقط با InviteSession معتبر | اگر عضو | ✅ | ✅ | با grant | فقط audit |
| ساخت Plan | ❌ (نیاز ورود) | ✅ | ✅ | ✅ | ❌ | ✅ |
| ویرایش محتوای Plan | ❌ | ❌ | ✅ | طبق grant | ❌ | کنترل‌شده + audit |
| تغییر visibility/price/join policy | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ (فقط Host) |
| انتشار / Draft | ❌ | ❌ | ✅ | طبق grant | ❌ | ✅ |
| لغو Plan | ❌ | ❌ | ✅ | طبق grant | ✅ (safety) | ✅ |
| تکمیل Plan | ❌ | ❌ | ✅ | طبق grant | ❌ | ✅ |
| حذف Plan | ❌ | ❌ | ✅ (soft) | ❌ | ❌ | ✅ + audit |

### 2.2 Membership & Join

| اقدام | Guest | Participant | Host | Co-host | Admin |
|---|---|---|---|---|---|
| Join (Open) | ❌ (نیاز ورود) | ✅ | ✅ | ✅ | — |
| درخواست Join (Approval) | ❌ | ✅ | — | — | — |
| تأیید/رد درخواست | ❌ | ❌ | ✅ | طبق grant | ✅ |
| دعوت کاربر | ❌ | ❌ | ✅ | طبق grant | ✅ |
| حذف عضو | ❌ | ❌ | ✅ | طبق grant | ✅ + audit |
| لغو عضویت خود | ❌ | ✅ | ✅ | ✅ | — |
| مشاهدهٔ فهرست اعضا | ❌ | فقط خودش + آنچه policy اجازه | ✅ | طبق grant | ✅ |
| **اعطای عضویت comped (بدون پرداخت)** | ❌ | ❌ | ✅ **فقط با دلیل + audit** | ❌ | ✅ + audit |

> **نمایش هویت شرکت‌کنندگان = Open Decision.** پیش‌فرض محافظه‌کارانه: فقط تعداد، نه هویت؛ مگر Plan صریحاً opt-in کند.
> **comped** یک اعطای معادل پول است: فقط Host/Admin، با `comped_reason` الزامی و رکورد AuditLog. هرگز توسط AI یا Co-host بدون grant.

### 2.3 Invitation

| اقدام | Guest | Host | Co-host | Admin |
|---|---|---|---|---|
| ساخت Invitation | ❌ | ✅ | طبق grant | ✅ |
| مشاهدهٔ token خام | — | فقط یک‌بار در لحظهٔ ساخت | ❌ | ❌ |
| Revoke | ❌ | ✅ | طبق grant | ✅ |
| استفاده از Invitation | ✅ (با token) | ✅ | ✅ | — |

### 2.4 Payment & Ticket

| اقدام | Participant | Host | Co-host | Admin |
|---|---|---|---|---|
| مشاهدهٔ پرداخت خود | ✅ | — | — | — |
| مشاهدهٔ پرداخت دیگران | ❌ | فقط وضعیت لازم (paid/unpaid)، نه جزئیات | ❌ | محدود + audit |
| Verify پرداخت | ❌ | ❌ **هرگز** | ❌ | فقط سیستم (webhook) |
| صدور/ابطال بلیت | ❌ | ✅ (ابطال با دلیل) | طبق grant | ✅ + audit |
| Refund | ❌ (درخواست) | ❌ | ❌ | ✅ + audit |
| Check-in | بلیت خود | ✅ | طبق grant | ✅ |

> **Host هرگز نمی‌تواند payment را verified کند.** فقط webhook معتبر سمت سرور.

### 2.5 Data & Privacy

| اقدام | Guest | Member | Host | Curator | Admin |
|---|---|---|---|---|---|
| مشاهدهٔ آدرس دقیق Private | ❌ | فقط پس از مجاز شدن | ✅ | ❌ | audit |
| مشاهدهٔ Memory خصوصی کاربر | ❌ | فقط خودش | ❌ **هرگز** | ❌ | ❌ |
| مشاهدهٔ Taste Profile | ❌ | فقط خودش | ❌ | ❌ | ❌ |
| Export دادهٔ خود | ❌ | ✅ | ✅ | — | — |
| حذف حساب | ❌ | ✅ | ✅ | — | — |
| مشاهدهٔ هویت گزارش‌دهنده | ❌ | ❌ | ❌ | ✅ (moderation) | ✅ |

---

## ۳. Invitation Scopes

| Scope | اجازه می‌دهد | اجازه نمی‌دهد |
|---|---|---|
| `VIEW_ONLY` | مشاهدهٔ Plan خصوصی (از طریق InviteSession) | Join، پرداخت |
| `JOIN` | مشاهده + Join رایگان | پرداخت |
| `JOIN_AND_PAY` | مشاهده + Join + پرداخت | نقش میزبان |
| `HOST_ASSIGNED` | نقش co-host/staff | تغییر مالکیت |

> **Ticket check-in credential کاملاً جداست.** QR دعوت ≠ QR بلیت. استفادهٔ متقابل ممنوع.

### InviteSession — مکانیزم اعطای دسترسی
`/join/{token}` پس از validate، یک **InviteSession** (HttpOnly cookie، plan-scoped، expiring،
session_hash) mint می‌کند. دسترسی به `/plan/{id}` خصوصی **فقط** از این session بررسی می‌شود،
نه از UUID. revoke/expire دعوت → session باطل → دسترسی قطع. (سند ۰۳ §2، ۰۲ §3.3)

### Guest write — محدودیت‌ها
| اقدام | الزام |
|---|---|
| رأی/زمان (availability/vote) | guest token **hashed + plan-scoped + expiring** + rate limit |
| گزارش Plan | عضو احرازشده، یا مهمان با fingerprint محدود + rate limit |
| بدون token | ❌ رد |

---

## ۴. قواعد Object-Level Authorization

هر درخواست باید این زنجیره را طی کند:

```
1. Authentication  → چه کسی است؟ (یا Guest)
2. Resource lookup → کدام Plan/Order/Ticket؟
3. Scoped role     → نقش این کاربر *در این Plan* چیست؟
4. Policy check    → آیا این نقش این اقدام را روی این منبع مجاز است؟
5. Field filter    → کدام فیلدها قابل بازگشت‌اند؟ (مثلاً آدرس دقیق)
6. Audit           → اگر حساس است، ثبت کن
```

**الگوهای ممنوع:**
- ❌ `if (user.role === 'admin')` بدون بررسی Plan
- ❌ فیلتر کردن در UI و بازگرداندن دادهٔ کامل از API
- ❌ IDOR: `/plan/{id}` بدون بررسی دسترسی
- ❌ بازگرداندن `address_exact` در payload عمومی

---

## ۵. Field-Level Visibility

| فیلد | Public | Private (قبل Join) | Private (بعد Join) | Host |
|---|---|---|---|---|
| عنوان/توضیح | ✅ | ✅ (اگر policy) | ✅ | ✅ |
| زمان | ✅ | ✅ | ✅ | ✅ |
| مکان تقریبی | ✅ | ✅ | ✅ | ✅ |
| **آدرس دقیق** | ✅ | ❌ | ✅ (طبق policy) | ✅ |
| ظرفیت/تعداد | ✅ | ✅ | ✅ | ✅ |
| هویت اعضا | طبق policy | ❌ | طبق policy | ✅ |
| پرداخت | — | — | فقط خودش | وضعیت لازم |

---

## ۶. نقاط اعمال (Enforcement Points)

| لایه | چه چیزی | ابزار |
|---|---|---|
| Route/Middleware | احراز هویت، redirect | session check |
| API/Server Action | object-level authz | policy function per resource |
| Query layer | فیلتر Private از search/sitemap | query builder + index |
| Serializer | field-level visibility | DTO per role |
| DB | invariants (capacity, unique membership) | constraint/index |
| UI | فقط UX، **نه امنیت** | disabled/hidden |

---

## ۷. معیار موفقیت این سند

- [ ] هر اقدام حساس یک actor مجاز و یک actor ممنوع صریح دارد.
- [ ] هر invariant امنیتی یک نقطهٔ اعمال دارد.
- [ ] Field-level visibility برای Private کامل است.
- [ ] Invitation scopes و تفکیک از ticket روشن است.
- [ ] هیچ اقدام مالی به Host واگذار نشده است.

---

## ۸. سؤالات باز

| # | سؤال | اثر |
|---|---|---|
| Q1 | نمایش هویت شرکت‌کنندگان پیش‌فرض چیست؟ | privacy، UX |
| Q2 | Co-host چه grantهایی دقیقاً دارد؟ | مدل grant |
| Q3 | Moderator به کدام فیلدهای Private دسترسی دارد؟ | privacy |
| Q4 | Support Agent چه سطحی از دادهٔ پرداخت می‌بیند؟ | privacy/compliance |
