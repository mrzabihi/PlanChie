# ADR-0011 — Observability

- **وضعیت:** Accepted (۲۰۲۶-۱۱-۲۹)
- **مرتبط:** `docs/architecture/08-observability-analytics.md`

---

## تصمیم

| ستون | ابزار |
|---|---|
| Logs | structured JSON (pino) → stdout → aggregator |
| Metrics | Prometheus-compatible (یا hosted) |
| Traces | OpenTelemetry (sampling) |
| Errors | Sentry (یا self-host) |
| Alerts | بر پایهٔ SLO |

## SLOهای پایلوت

| متریک | هدف |
|---|---|
| availability | 99.5% |
| p95 API latency | < 300ms |
| p95 page LCP | < 2.5s |
| payment success rate | > 98% (بدون خطای سیستمی) |
| check-in success | > 99% |

## قواعد

- **هیچ secret/PII در log.**
- هر request یک `request_id` دارد.
- هر job async یک `job_id` + `idempotency_key`.
- Alert فقط برای چیز قابل‌اقدام.

## پیامدها

- R1 شامل structured logging + `/health` + `/ready`.
- dashboard پایه در R1؛ کامل در R6.
