# ۰۸ — Observability و Analytics

> **PlanChie? · نسخه ۱.۰ · ۲۰۲۶-۱۱-۲۹** · Accepted
> ADR: 0011 · `PROJECT_KNOWLEDGE.md` §22

---

## ۱. Logs

- structured JSON (pino)
- فیلدها: `level, time, request_id, user_id_hash, route, status, latency_ms, error_code`
- **ممنوع:** token، OTP، phone، address_exact، payment secret

## ۲. Metrics (Prometheus)

| متریک | نوع |
|---|---|
| `http_request_duration_seconds` | histogram |
| `http_requests_total` | counter |
| `db_query_duration_seconds` | histogram |
| `recommendation_latency_seconds` | histogram |
| `embedding_backlog` | gauge |
| `payment_success_total` / `payment_failure_total` | counter |
| `checkin_total` | counter |
| `job_failures_total` | counter |

## ۳. Traces (OpenTelemetry)

- هر request یک trace.
- span برای: authz، db query، adapter call، job.
- sampling: ۱۰٪ production، ۱۰۰٪ staging.

## ۴. Alerts (SLO-based)

| Alert | شرط |
|---|---|
| availability drop | error rate > 1% (5min) |
| latency | p95 > 500ms (10min) |
| payment failure | failure rate > 5% (10min) |
| embedding backlog | > 1000 (30min) |
| job failure | > 10 (10min) |
| DB connection | pool > 90% |

## ۵. Analytics Event Taxonomy

هر event: `schema_version, actor_role, plan_mode, visibility, price_model, category, source_surface, ranker_version, timestamp, consent_context`.

```
plan_list_viewed · recommendation_requested · recommendation_impression
recommendation_opened · recommendation_hidden · search_submitted · filter_applied
plan_detail_viewed · plan_saved · plan_creation_started · plan_draft_saved
plan_published · invitation_created · invitation_opened · invitation_revoked
join_started · join_requested · join_approved · membership_confirmed
checkout_started · payment_verified · payment_failed · refund_requested
refund_completed · ticket_issued · ticket_checked_in · attendance_verified
plan_cancelled · plan_completed · feedback_submitted · taste_consent_changed
social_request_sent · social_connection_accepted · plan_reported
moderation_action_taken
```

**ممنوع در analytics:** raw token، ticket secret، payment secret، private location، PII حساس.

## ۶. North Star & Guardrails

| متریک | تعریف |
|---|---|
| **North Star** | Verified Completed Participations / هفته |
| guardrail: safety | شکایت ایمنی |
| guardrail: data | دادهٔ غلط گزارش‌شده |
| guardrail: privacy | حادثهٔ افشای Private |
| guardrail: payment | خطای پرداخت/بلیت |
| guardrail: recommendation | hard-constraint violation (هدف صفر) |
| guardrail: perf | LCP/CLS |

## ۷. Dashboards

1. **Product:** North Star، funnel (view→join→attend)، retention
2. **Commerce:** payment success، refund، reconciliation
3. **Recommendation:** CTR، hard-violation، latency، coverage
4. **Ops:** error rate، latency، job backlog، DB health

## ۸. معیار موفقیت

- [ ] هر request trace دارد.
- [ ] هیچ PII در log/analytics نیست.
- [ ] alertها actionable.
- [ ] North Star قابل اندازه‌گیری.
