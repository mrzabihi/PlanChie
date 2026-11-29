# ADR-0003 — احراز هویت و نشست

- **وضعیت:** **Accepted** (تأیید مالک — ۲۰۲۶-۱۱-۲۹)
- **مرتبط:** `docs/architecture/06-security-privacy-architecture.md`، سند ۰۴

---

## تصمیم

| مورد | انتخاب |
|---|---|
| مسیر اصلی | **OTP موبایل** (۶ رقم، ۲ دقیقه اعتبار، حداکثر ۵ تلاش) |
| مسیر جایگزین | **Email magic link** |
| نشست | **HttpOnly, Secure, SameSite=Lax cookie** + rotation + absolute/idle timeout |
| ذخیرهٔ نشست | جدول `Session` در Postgres (session_hash، نه token خام) |
| Rate limit | per-IP + per-identifier (Redis) |
| Guest | بدون حساب؛ فقط browsing + رأی/زمان با guest token scoped |

## چرا OTP موبایل

1. شمارهٔ موبایل در ایران رایج‌ترین شناسه است.
2. بدون رمز = friction کمتر برای ورود سریع به Plan.
3. Adapter برای SMS provider (Kavenegar/Ghasedak) با fallback.

## قواعد امنیتی

- OTP هرگز log نمی‌شود؛ فقط hash با TTL کوتاه.
- پاسخ یکسان برای «شماره وجود دارد/ندارد» (بدون enumeration).
- نشست پس از تغییر حساس (تغییر شماره، حذف حساب) باطل می‌شود.
- CSRF: SameSite + token برای mutationهای cross-site.
- نقش per-Plan در لایهٔ authz است، نه در auth (سند ۰۴).

## پیامدها

- Guest browsing جدا از auth.
- حذف حساب = soft-delete + anonymization (ADR-0012).
- SMS provider یک adapter است؛ بدون آن، email fallback کار می‌کند.

## معیار بازبینی

اگر نرخ تحویل SMS پایین یا هزینه بالا شد، وزن به email/passkey منتقل می‌شود.
