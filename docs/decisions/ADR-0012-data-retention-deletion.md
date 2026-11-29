# ADR-0012 — Retention و حذف داده

- **وضعیت:** Accepted (۲۰۲۶-۱۱-۲۹) — تصمیم D8
- **مرتبط:** `docs/architecture/06-security-privacy-architecture.md`

---

## تصمیم

| داده | Retention | حذف حساب |
|---|---|---|
| حساب کاربر | تا حذف | soft-delete فوری + anonymize طی ۳۰ روز |
| Payment/Order | الزام قانونی (نگه‌داری) | anonymized (بدون PII) |
| AuditLog | بلندمدت | نگه‌داری (بدون PII مستقیم) |
| Session | تا expire | حذف فوری |
| Invitation/Ticket token | تا expire/revoke | حذف |
| Recommendation impression | ۹۰ روز | anonymized |
| Analytics | aggregate | بدون PII |

## جریان حذف حساب

```
1. کاربر درخواست حذف → تأیید
2. soft-delete فوری (status=deleted، دسترسی قطع، session revoke)
3. Export دادهٔ کاربر در دسترس (قبل از حذف)
4. job ۳۰ روزه → anonymize:
   - phone/email → null
   - display_name → "کاربر حذف‌شده"
   - Planهای Host → منتقل/آرشیو طبق policy
   - Payment/Order → نگه‌داری anonymized
5. AuditLog ثبت می‌شود
```

## قواعد

- حذف **برگشت‌ناپذیر** پس از ۳۰ روز.
- دادهٔ مالی هرگز کامل حذف نمی‌شود (الزام قانونی) اما PII پاک می‌شود.
- Export کامل قبل از حذف.

## پیامدها

- job زمان‌بندی‌شده در R1.
- سیاست مکتوب برای حقوقی.
