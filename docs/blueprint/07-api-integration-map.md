# ۰۷ — نقشهٔ API و یکپارچه‌سازی (API & Integration Map)

> **R0 Blueprint · PlanChie?**
> نسخه ۱.۰ — ۲۰۲۶-۱۱-۲۹ · وضعیت: **در انتظار تأیید**
> مرجع: `PROJECT_KNOWLEDGE.md` §21، §22، §14

> ⚠️ **این سند قرارداد منطقی است، نه OpenAPI نهایی.** شکل دقیق (REST/GraphQL/RPC) به تصمیم stack
> (ADR-0001) وابسته است. اصول زیر مستقل از stack معتبرند.

---

## ۱. اصول API

1. **همهٔ endpointها object-level authz دارند** (سند ۰۴).
2. **همهٔ عملیات مالی/عضویت idempotent** هستند (idempotency key).
3. **همهٔ webhookها signed + replay-protected** هستند.
4. **همهٔ پاسخ‌ها field-filtered** بر اساس نقش (DTO per role).
5. **خطاها ساختاریافته** هستند: `code`, `message_fa`, `details`, `retryable`.
6. **هیچ secret/token در log یا analytics نیست.**
7. **AI هرگز state را مستقیم تغییر نمی‌دهد** — فقط پیشنهاد می‌دهد.

---

## ۲. مرزهای Adapter

```
┌─────────────────────────────────────────────────────────┐
│                    PlanChie Core (monolith)              │
│  Identity · Plan · Membership · Commerce · Discovery     │
└───────┬──────────┬──────────┬──────────┬──────────┬──────┘
        │          │          │          │          │
   ┌────▼───┐ ┌───▼────┐ ┌───▼────┐ ┌───▼────┐ ┌──▼─────┐
   │Payment │ │Notif.  │ │  Map   │ │ Media  │ │  AI    │
   │Adapter │ │Adapter │ │Adapter │ │Adapter │ │Adapter │
   └────┬───┘ └───┬────┘ └───┬────┘ └───┬────┘ └──┬─────┘
        │         │          │          │         │
   [درگاه]   [SMS/Email]  [Neshan/   [Storage/  [LLM]
                            MapLibre]   CDN]
```

**قاعده:** Core هرگز مستقیماً به provider وابسته نیست. هر adapter: timeout، retry، circuit breaker، fallback قطعی.

---

## ۳. Endpoint Sketch (به تفکیک Context)

### Identity
| Method | Path | Authz | نکته |
|---|---|---|---|
| POST | `/auth/register` | public | rate limit |
| POST | `/auth/login` | public | rate limit، بدون leak |
| POST | `/auth/logout` | member | |
| GET | `/me` | member | |
| PATCH | `/me` | member | |
| DELETE | `/me` | member | soft-delete + data path |

### Plan
| Method | Path | Authz | نکته |
|---|---|---|---|
| GET | `/plans` | public | فقط public+published |
| GET | `/plans/{id}` | public / InviteSession / member | field filter؛ Private فقط با InviteSession |
| POST | `/plans` | member | draft |
| PATCH | `/plans/{id}` | host/co-host | audit |
| POST | `/plans/{id}/publish` | host | validation؛ اگر review لازم → pending_review |
| POST | `/plans/{id}/cancel` | host/admin | notify + refund path |
| POST | `/plans/{id}/complete` | host | |
| GET | `/plans/{id}/manage` | host/co-host | dashboard |
| GET | `/me/plans` | member | Planهای من (میزبان + شرکت‌کننده) |
| GET | `/me/export` | member | export دادهٔ خود |
| GET | `/places/{slug}` | public | جزئیات مکان |
| GET | `/experiences/{slug}` | public | جزئیات تجربه |
| GET | `/routes/{slug}` | public | جزئیات مسیر |
| GET | `/creators/{slug}` | public | صفحهٔ برگزارکننده (R8) |

### Membership & Invitation
| Method | Path | Authz | نکته |
|---|---|---|---|
| POST | `/plans/{id}/join` | member | idempotent، capacity atomic |
| POST | `/plans/{id}/join-requests` | member | approval flow |
| POST | `/join-requests/{id}/approve` | host | |
| POST | `/join-requests/{id}/reject` | host | |
| POST | `/plans/{id}/invitations` | host | token یک‌بار برمی‌گردد |
| POST | `/invitations/{id}/revoke` | host | |
| GET | `/join/{token}` | guest | validate، field filter، mint InviteSession |
| POST | `/join/{token}/accept` | guest/member | |
| POST | `/plans/{id}/availability` | guest/member | **rate-limited + guest token hashed** |
| POST | `/plans/{id}/votes` | guest/member | **rate-limited + guest token hashed** |

### Commerce
| Method | Path | Authz | نکته |
|---|---|---|---|
| POST | `/plans/{id}/orders` | member | hold atomic، idempotency، tier |
| POST | `/orders/{id}/pay` | owner | initiate provider |
| GET | `/orders/{id}` | owner | status |
| POST | `/webhooks/payment/{provider}` | signed | verify + idempotent |
| POST | `/orders/{id}/refund` | admin | audit |
| GET | `/tickets/{id}` | owner | QR credential |
| POST | `/tickets/{id}/check-in` | staff | idempotent، duplicate flag (پولی) |
| POST | `/plans/{id}/memberships/{id}/check-in` | staff | **check-in رایگان (بدون ticket)** |
| GET | `/plans/{id}/check-in-snapshot` | staff | guest list + signed credentials (آفلاین) |
| POST | `/plans/{id}/check-in-sync` | staff | batch reconcile اسکن آفلاین |

### Discovery & Recommendation
| Method | Path | Authz | نکته |
|---|---|---|---|
| GET | `/discover` | public | فیلتر، نرمال‌سازی فارسی |
| GET | `/search?q=` | public | typo tolerance |
| POST | `/recommendations` | guest/member | pipeline، explanation |
| POST | `/recommendations/{id}/feedback` | guest/member | impression/action |

### Editorial
| Method | Path | Authz | نکته |
|---|---|---|---|
| GET | `/mag` | public | |
| GET | `/mag/{slug}` | public | CTA به Plan |
| GET | `/worlds/{slug}` | public | |

### Profile / Taste / Memory
| Method | Path | Authz | نکته |
|---|---|---|---|
| GET/PATCH | `/me/taste` | member | consent الزامی |
| POST | `/me/taste/consent` | member | opt-in/out |
| GET/POST | `/me/memory` | member | private |
| POST | `/plans/{id}/feedback` | participant | private |

### Trust & Admin
| Method | Path | Authz | نکته |
|---|---|---|---|
| POST | `/plans/{id}/reports` | member/guest | reporter مخفی |
| GET | `/admin/reports` | moderator | |
| POST | `/admin/reports/{id}/action` | moderator | audit |
| GET | `/admin/audit` | admin | |

---

## ۴. قرارداد Webhook پرداخت

```
POST /webhooks/payment/{provider}
Headers: signature, timestamp, event-id
Body: { provider_reference, order_id, amount, currency, status, ... }

1. verify signature (secret سمت سرور)
2. reject replay (event-id / timestamp window)
3. load Order by provider_reference
4. verify amount + currency مطابق Order
5. if already Verified → 200 (idempotent، بدون اثر)
6. atomic: Payment.Verified + Order.Paid + Membership.Confirmed + Ticket.Issued
7. اگر هر مرحله شکست → ReconciliationRequired + alert
8. 200 فقط پس از commit موفق
```

**قاعده:** redirect مرورگر هرگز جای webhook را نمی‌گیرد.

---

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

**ممنوع در analytics:** raw invitation token، ticket secret، payment secret، private location، PII حساس.

---

## ۶. معیار موفقیت این سند

- [ ] هر context endpointهای اصلی و authz خود را دارد.
- [ ] قرارداد webhook کامل و idempotent است.
- [ ] adapterها با fallback مشخص‌اند.
- [ ] taxonomy با North Star و guardrails سازگار است.
- [ ] هیچ endpoint بدون authz تعریف نشده است.

---

## ۷. سؤالات باز

| # | سؤال | اثر |
|---|---|---|
| Q1 | REST یا GraphQL یا RPC؟ | شکل API |
| Q2 | provider پرداخت/پیامک/نقشه؟ | adapter |
| Q3 | realtime برای Plan Together لازم است؟ | websocket/SSE |
| Q4 | analytics self-hosted یا SaaS؟ | privacy |
