# ۰۱ — معماری سیستم (System Architecture)

> **PlanChie? · نسخه ۱.۰ · ۲۰۲۶-۱۱-۲۹**
> وضعیت: **Accepted** — مبنای R1
> ADRهای مرتبط: 0001 (stack)، 0005 (module boundaries)، 0006 (recommendation)، 0010 (security)

---

## ۱. نمای کلی (C4 — Level 1)

```
                         ┌──────────────────────────────┐
                         │        کاربر (موبایل/دسکتاپ)   │
                         │   Guest · Member · Host · Staff│
                         └───────────────┬──────────────┘
                                         │ HTTPS
                         ┌───────────────▼──────────────┐
                         │      CDN + Reverse Proxy      │
                         │   (Caddy/Nginx + cache static)│
                         └───────────────┬──────────────┘
                                         │
        ┌────────────────────────────────▼─────────────────────────────────┐
        │                    Next.js App (Node 22)                          │
        │  ┌──────────────┐  ┌──────────────┐  ┌───────────────────────┐   │
        │  │  RSC / SSR   │  │ Route Handlers│  │  Server Actions       │   │
        │  │  (pages)     │  │  (REST API)   │  │  (mutations)          │   │
        │  └──────┬───────┘  └──────┬───────┘  └──────────┬────────────┘   │
        │         └─────────────────┼─────────────────────┘                │
        │                  ┌────────▼─────────┐                            │
        │                  │  Application Core │  ← modular monolith        │
        │                  │  (domain modules) │    (ADR-0005)              │
        │                  └────────┬─────────┘                            │
        └───────────────────────────┼──────────────────────────────────────┘
                                    │
        ┌───────────┬───────────────┼───────────────┬──────────────┐
        │           │               │               │              │
   ┌────▼────┐ ┌────▼────┐    ┌─────▼─────┐   ┌─────▼─────┐  ┌─────▼─────┐
   │Postgres │ │  Redis  │    │ S3/MinIO  │   │  pg-boss  │  │  Workers  │
   │+pgvector│ │cache/RL │    │  media    │   │  (queue)  │  │ (Python)  │
   └─────────┘ └─────────┘    └───────────┘   └───────────┘  └─────┬─────┘
                                                                   │
                                                          ┌────────▼────────┐
                                                          │ Embedding +     │
                                                          │ Recommend jobs  │
                                                          └─────────────────┘
```

---

## ۲. لایه‌ها (Layered Architecture)

```
┌─────────────────────────────────────────────────────────────┐
│  Presentation   │  RSC pages · Client islands · PWA shell    │
├─────────────────────────────────────────────────────────────┤
│  Interface      │  Route Handlers · Server Actions · DTOs     │
├─────────────────────────────────────────────────────────────┤
│  Application    │  Use-cases · Orchestration · Transactions   │
├─────────────────────────────────────────────────────────────┤
│  Domain         │  Entities · Invariants · State machines     │
│                 │  (بدون وابستگی به framework/DB)             │
├─────────────────────────────────────────────────────────────┤
│  Infrastructure │  Repositories · Adapters · Jobs · Cache     │
└─────────────────────────────────────────────────────────────┘
```

**قاعدهٔ سخت:** Domain به هیچ‌چیز بیرونی وابسته نیست. Application به Domain وابسته است. Infrastructure به Domain وابسته است (Dependency Inversion). Presentation فقط Application را می‌شناسد.

---

## ۳. ماژول‌های دامنه (Bounded Contexts)

| ماژول | مسئولیت | موجودیت‌های اصلی |
|---|---|---|
| **Identity** | کاربر، نشست، OTP، نقش | User, Session, UserPreference |
| **Plan** | Plan، ابعاد، lifecycle، PlanStop | Plan, PlanLocation, PlanSchedule, PlanStop, PlanMedia, PriceTier |
| **Membership** | عضویت، join، approval، invitation | PlanMembership, JoinRequest, Invitation, InviteSession |
| **Commerce** | Order، Payment، Ticket، refund | Order, Payment, Ticket |
| **CheckIn** | حضور، اسکن، snapshot، آفلاین | CheckIn, CheckInAttempt, DeviceAuthorization, CheckInSnapshot |
| **Discovery** | جستجو، فیلتر، Worlds، catalog | CatalogItem, VerificationRecord, DataSource |
| **Recommendation** | pipeline، embedding، explanation | RecommendationRequest, Impression, Action, Embedding |
| **Editorial** | مجله، مجموعه، curation | EditorialArticle, EditorialCollection |
| **Taste** | سلیقه، consent، memory | TasteProfile, Memory, UserFeedback |
| **Social** | connection دوطرفه، block | SocialConnection |
| **Trust** | report، moderation، audit | PlanReport, ModerationReport, AuditLog |
| **Notification** | اطلاع‌رسانی | Notification |
| **Organizer** | سازمان، staff، verification | Organization, OrganizationMember, Organizer, Creator |

**قواعد مرز:**
- هر ماژول فقط از طریق **interface عمومی** خود (نه import مستقیم جدول دیگری) استفاده می‌شود.
- ارتباط بین ماژول‌ها: **domain events** (in-process) یا **query interface**.
- هیچ ماژول به جدول ماژول دیگر JOIN نمی‌زند؛ از read-model یا query interface استفاده می‌کند.

### ۳.۱ آشتی با دانش‌نامه (۱۶ context)

`PROJECT_KNOWLEDGE.md` §۶ شانزده context نام می‌برد. نگاشت:

| context دانش‌نامه | در این معماری |
|---|---|
| Identity | **Identity** |
| Profile/Taste | **Taste** (پروفایل در Identity) |
| Plan Management | **Plan** |
| Discovery | **Discovery** |
| Recommendation | **Recommendation** |
| Membership/Invitations | **Membership** |
| Ticketing/Payments | **Commerce** |
| Check-in | **CheckIn** |
| Social Connections | **Social** |
| Notifications | **Notification** |
| Organizer | **Organizer** |
| Trust/Safety | **Trust** |
| Editorial/Catalog | **Editorial** (+ Catalog در Discovery) |
| Analytics | **cross-cutting** (سند ۰۸؛ نه ماژول دامنه) |
| Admin/Support | **surface** روی Trust/Identity (نه ماژول جدا) |
| Online Session/Live | **خارج از MVP** (R9+؛ schema آماده) |

> پس **۱۳ ماژول دامنه** + Analytics (cross-cutting) + Admin (surface) + Online (future) = ۱۶ context دانش‌نامه. هیچ context حذف نشده است.

---

## ۴. جریان درخواست (Request Flow)

```
Request
  → Middleware (auth, rate-limit, locale, security headers)
  → Route Handler / Server Action
  → Authz Guard (object-level، سند ۰۴)
  → Application Use-Case (transaction boundary)
  → Domain (invariants، state transitions)
  → Repository (Postgres)
  → Domain Events → (queue: notification, embedding, analytics)
  → Response DTO (field-filtered per role)
```

---

## ۵. جریان‌های async (Out-of-band)

| جریان | محرک | پردازش |
|---|---|---|
| Embedding تولید | Plan publish، profile update، feedback | pg-boss job → Python worker → pgvector |
| Recommendation precompute | nightly + on-demand | pg-boss → Python worker → cache |
| Notification | domain event | pg-boss → adapter (SMS/email/push) |
| Recheck دادهٔ حساس به زمان | pg_cron | job → VerificationRecord update |
| Analytics rollup | nightly | pg-boss → aggregate tables |
| Account deletion | user request | pg-boss → 30-day anonymization |

**قاعده:** هیچ جریان async نباید منبع حقیقت را تغییر دهد بدون idempotency. هر job یک `idempotency_key` دارد.

---

## ۶. محیط‌ها و استقرار

| محیط | هدف | داده |
|---|---|---|
| dev | توسعهٔ محلی | docker-compose، seed مصنوعی |
| staging | تست پذیرش | دادهٔ مصنوعی، دسترسی محدود |
| production | پایلوت تهران | دادهٔ واقعی، backup روزانه |

**استقرار:** immutable image → migration (جدا) → health check → traffic switch → rollback در صورت خطا.

---

## ۷. تصمیم‌های کلیدی معماری (خلاصه)

| # | تصمیم | ADR |
|---|---|---|
| 1 | modular monolith با مرزهای سخت | 0005 |
| 2 | Postgres تنها store + pgvector | 0002 |
| 3 | Python worker جدا برای embedding/recommend | 0006 |
| 4 | adapter برای هر provider خارجی | 0005 |
| 5 | domain events in-process + pg-boss | 0005 |
| 6 | object-level authz ساختاری (withAuthz) | 0010 |
| 7 | PWA با stale-while-revalidate برای ticket/QR | 0008 |
| 8 | ظرفیت با `seats_taken` (holdها صندلی می‌گیرند) | 0002 |

---

## ۸. معیار موفقیت این سند

- [ ] هر ماژول مرز و interface مشخص دارد.
- [ ] Domain بدون وابستگی بیرونی است.
- [ ] هر جریان async idempotent است.
- [ ] هیچ ماژول به جدول ماژول دیگر JOIN نمی‌زند.
- [ ] adapter برای هر provider خارجی وجود دارد.
