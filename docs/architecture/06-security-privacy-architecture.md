# ۰۶ — معماری امنیت و حریم خصوصی

> **PlanChie? · نسخه ۱.۰ · ۲۰۲۶-۱۱-۲۹** · Accepted
> ADR: 0003، 0010، 0012 · سند ۰۴

---

## ۱. مدل تهدید (خلاصه)

| تهدید | کنترل |
|---|---|
| IDOR (دسترسی به Plan/Order دیگران) | object-level authz مرکزی |
| نشت Plan خصوصی | InviteSession + field filter + noindex |
| جعل پرداخت | فقط webhook سمت سرور + signature + amount check |
| Overselling | transaction + unique index + CHECK |
| Ballot stuffing | guest token hashed + rate limit |
| Enumeration کاربر | پاسخ یکسان + rate limit |
| XSS | escape + CSP + بدون dangerouslySetInnerHTML |
| CSRF | SameSite + token |
| SSRF | allowlist برای URL خارجی |
| Secret leak | secret scanning + env |
| Session hijack | HttpOnly + rotation + revoke |

---

## ۲. لایه‌های دفاعی

```
1. Edge: TLS, rate limit, WAF (اختیاری), security headers
2. Auth: session validation
3. Authz: object-level guard
4. Input: validation (zod) + sanitization
5. Domain: invariants
6. DB: constraints + RLS (اختیاری)
7. Output: field filter + escape
8. Audit: log حساس
```

---

## ۳. Security Headers

```
Strict-Transport-Security: max-age=63072000; includeSubDomains
Content-Security-Policy: default-src 'self'; ...
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: geolocation=(self), camera=(self)
```

---

## ۴. حریم خصوصی (Privacy by Default)

| اصل | پیاده‌سازی |
|---|---|
| بدون feed عمومی | ✅ |
| بدون followers | ✅ (فقط connection دوطرفه) |
| بدون DM | ✅ |
| بدون live location | ✅ |
| بدون public attendance | ✅ (D7) |
| Private Plan محافظت‌شده | InviteSession + noindex |
| Social opt-in | consent الزامی |
| Analytics بدون PII | taxonomy محدود |
| User embedding با consent | `consent` flag |

---

## ۵. دادهٔ حساس

| داده | at rest | in transit | in log |
|---|---|---|---|
| phone | hash + enc | TLS | ❌ |
| OTP | hash | TLS | ❌ |
| session token | hash | TLS | ❌ |
| invitation token | hash | TLS | ❌ |
| ticket credential | hash + signed | TLS | ❌ |
| address_exact | plain (DB) | TLS | ❌ |
| payment ref | plain | TLS | masked |

---

## ۶. Check-in آفلاین — امنیت

- credential امضاشده با **private key سمت سرور** (Ed25519).
- دستگاه فقط **public key** دارد.
- snapshot قبل رویداد، با expiry.
- اسکن آفلاین → sync → reconcile.
- **server secret هرگز روی دستگاه نیست.**

---

## ۷. Checklist قبل از Production

- [ ] همهٔ endpointها authz دارند.
- [ ] هیچ secret در repo/log نیست.
- [ ] CSP فعال.
- [ ] rate limit روی auth/guest-write.
- [ ] backup + restore drill.
- [ ] penetration checklist.
- [ ] privacy policy مکتوب.
- [ ] حذف حساب کار می‌کند.

---

## ۸. معیار موفقیت

- [ ] هر تهدید کنترل دارد.
- [ ] هیچ دادهٔ حساس در log نیست.
- [ ] Private leak test پاس.
- [ ] payment forgery test پاس.
