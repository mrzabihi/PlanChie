# ADR-0007 — زیرساخت پایه (CI/CD، محیط، Backup)

- **وضعیت:** Accepted (۲۰۲۶-۱۱-۲۹)
- **مرتبط:** `docs/architecture/05-scalability-capacity.md`

---

## تصمیم

| مورد | انتخاب |
|---|---|
| CI | GitHub Actions (یا GitLab CI) — build, lint, typecheck, test, secret-scan, size-budget |
| CD | immutable Docker image → staging → manual promote → production |
| Migration | جدا از deploy؛ expand/contract؛ lock_timeout |
| Backup | روزانه full + WAL archiving؛ restore drill ماهانه |
| Secrets | env/secret manager؛ secret scanning در CI |
| Monitoring | structured logs + metrics + alerts (ADR-0011) |
| Feature flags | جدول ساده در DB یا env؛ برای rollout تدریجی |

## قواعد

- **هیچ deploy بدون migration سازگار با نسخهٔ قبلی.**
- **rollback:** image قبلی + migration سازگار (expand/contract تضمین می‌کند).
- **health check:** `/health` (liveness) + `/ready` (DB/Redis).
- **backup restore drill:** الزامی قبل از production.

## پیامدها

- R1 شامل CI pipeline کامل است.
- هر release یک tag immutable دارد.
