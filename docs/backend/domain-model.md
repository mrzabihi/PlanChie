# مدل دامنه و قراردادهای API پلن‌چیه؟

> تاریخ: ۲۰۲۶-۱۲-۰۵ · مکمل: `docs/blueprint/` (R0 مصوب) و `docs/architecture/`

## موجودیت‌ها و وضعیت فعلی

| موجودیت | جدول DB | وضعیت | یادداشت |
|---|---|---|---|
| User | `app_user` | ✅ | + `role` (user/curator/admin) از R2 |
| UserSession | `user_session` | ✅ | httpOnly cookie، انقضا |
| Plan | `plan` | ✅ | ابعاد کامل از R2؛ `timing`/`scope` در 0004 |
| PlanLocation | `plan_location` | ✅ | آدرس + مختصات اختیاری |
| Report | `report` | ✅ | SAFE-001 |
| Place | — | 🔶 0004 | مستقل از مختصات پلن؛ یک مکان چند پلن |
| PlanParticipant | — | 🔶 R4 | نقش رابطه‌ای: creator/co_host/participant/invitee |
| PlanInvitation | — | 🔶 R4 | توکن غیرقابل‌حدس + انقضا + لغو |
| Friendship | — | 🔶 آینده | opt-in دوطرفه |
| Group | — | 🔶 آینده | + GroupMember؛ community/tribe = نوع، نه جدول تکراری |
| Memory | — | 🔶 آینده | + MemoryMedia؛ سطح دسترسی |
| Expense/Settlement | — | 🔶 R8+ | ریال ذخیره، تومان نمایش؛ بدون floating point |
| Article | — | 🔶 آینده | Draft/Review/Published/Archived |

## ابعاد پلن — شناسه‌های پایدار

```sql
-- migration 0004 (طرح)
timing   TEXT NOT NULL DEFAULT 'schedule' CHECK (timing IN ('moment','schedule'))
scope    TEXT NOT NULL DEFAULT 'group'    CHECK (scope IN ('self','group','community','tribe'))
```

نمونه‌ی ترکیب معتبر: حضوری + خصوصی + بلیت‌دار + زمان‌بندی‌شده + گروه.
نمونه‌ی نامعتبر (رد می‌شود): `self` + `ticket` عمومی — پلن شخصی بلیت عمومی نمی‌فروشد.

## چرخه‌ی عمر پلن (وضعیت موجود، بدون تغییر)

```
draft → pending_review → published → full → in_progress → completed
draft → published (خصوصی)                    ↘ cancelled
```

- `published_at` دقیقاً روی گذار انتشار ست می‌شود (CHECK موجود)
- RC9: انتشار با UPDATE شرطی اتمیک — double-submit بی‌اثر
- زمان با timezone معتبر IANA (پیش‌فرض `Asia/Tehran`) ذخیره می‌شود؛ نمایش جلالی از مقدار ذخیره جدا است

## قراردادهای API موجود

| Endpoint | متد | وضعیت |
|---|---|---|
| `/api/auth/otp/request` | POST | ✅ rate-limited |
| `/api/auth/otp/verify` | POST | ✅ HMAC + replay-safe |
| `/api/auth/logout` | POST | ✅ |
| `/api/plans` | GET/POST | ✅ |
| `/api/plans/[id]` | GET/PATCH | ✅ host-only, draft-only |
| `/api/plans/[id]/publish` | POST | ✅ RC9-safe |
| `/api/plans/[id]/cancel` | POST | ✅ host/admin |
| `/api/reports` | POST | ✅ |

**الگوی خطا (رعایت‌شده در همه):** `AppError` → کد وضعیت HTTP + `message_fa` فارسی.
**احراز هویت:** مهمان → 401؛ غیرمجاز → 403 (بدون لو دادن وجود منبع خصوصی).

## قراردادهای آینده (طرح، نه قابلیت)

- `GET /api/discover?q=&world=&delivery=&timing=&price=` — جست‌وجوی فارسی با نرمال‌سازی ی/ک/نیم‌فاصله/اعداد؛ predicate عمومی سمت سرور
- `POST /api/plans/[id]/join` — R4؛ idempotent، ضد فروش بیش از ظرفیت
- `POST /api/invitations` — R4؛ توکن ۲۵۶بیتی، انقضا، QR فقط پیش‌نمایش می‌دهد نه مجوز
- پیشنهادگر: `GET /api/recommendations?context=home` — MVP قانون‌محور با دلیل فارسی برای هر پیشنهاد

## قواعد امنیتی (مصوب و برقرار)

1. عمومی/خصوصی بودن سمت سرور اعمال می‌شود، نه با پنهان‌کردن دکمه
2. QR به‌تنهایی مجوز نمی‌دهد — اعتبار دعوت همیشه سروری بررسی می‌شود
3. پرداخت/بلیت بدون ارائه‌دهنده‌ی واقعی پیاده نمی‌شود
4. عملیات چندمرحله‌ای تراکنشی + idempotent هستند
5. آپلود رسانه: مالکیت، نوع فایل، حجم، سطح دسترسی، اجازه انتشار
