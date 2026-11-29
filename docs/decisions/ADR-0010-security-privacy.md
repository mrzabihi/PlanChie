# ADR-0010 — امنیت و حریم خصوصی

- **وضعیت:** Accepted (۲۰۲۶-۱۱-۲۹)
- **مرتبط:** `docs/architecture/06-security-privacy-architecture.md`، سند ۰۴

---

## تصمیم

### احراز هویت و مجوز
- Auth در ADR-0003.
- **Object-level authz** در یک لایهٔ مرکزی (guard) — نه پراکنده.
- زنجیره: Authentication → Resource lookup → Scoped role → Policy → Field filter → Audit.

### دادهٔ حساس
| داده | ذخیره |
|---|---|
| شماره موبایل | `phone_hash` (lookup) + `phone_enc` (بازیابی) |
| OTP | فقط hash، TTL کوتاه |
| Session/Invitation/Ticket token | فقط hash |
| آدرس دقیق Private | مخفی تا مجاز (field filter) |
| IP | hash |

### رمزنگاری
- TLS اجباری.
- دادهٔ حساس در rest: رمزنگاری ستونی برای `phone_enc`.
- کلیدها در secret manager؛ rotation.

### حریم خصوصی
- **بدون feed عمومی، followers، DM، live location، public attendance.**
- Social opt-in + mutual consent.
- Private Plan هرگز در search/sitemap/autocomplete/API غیرمجاز.
- Analytics بدون PII حساس.

### OWASP
- CSRF (SameSite + token)، XSS (escape + CSP)، SSRF (allowlist)، injection (parameterized queries)، IDOR (object-level authz).

## پیامدها

- security-reviewer در هر PR مالی/auth.
- secret scanning در CI.
- penetration checklist قبل از production.
