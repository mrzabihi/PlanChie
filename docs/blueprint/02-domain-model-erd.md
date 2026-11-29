# ۰۲ — مدل دامنه و ERD

> **R0 Blueprint · PlanChie?**
> نسخه ۱.۰ — ۲۰۲۶-۱۱-۲۹ · وضعیت: **در انتظار تأیید**
> مرجع: `PROJECT_KNOWLEDGE.md` §6، §7، §14

> ⚠️ **این سند منطقی است، نه DDL.** نوع داده‌ها و نام دقیق ستون‌ها در R1 توسط
> `planchie-database-architect` و بر اساس موتور دیتابیس انتخابی نهایی می‌شود.
> **موتور دیتابیس هنوز Open Decision است** (ADR-0002).
>
> **وابستگی موتور:** برخی مکانیزم‌های اعمال invariant در این سند مخصوص PostgreSQL هستند
> (partial unique index برای I2، `timestamptz`، `jsonb`). اگر موتور دیگری انتخاب شود،
> مکانیزم معادل (مثلاً generated column + unique key) باید در ADR-0002 ثبت شود.
> **ADR-0002 پیش‌نیاز سخت R1 است** — تا Accepted نشود، متن schema الزام‌آور نیست.

---

## ۱. قواعد مدل‌سازی (اعمال‌شده در همهٔ موجودیت‌ها)

| قاعده | تصمیم |
|---|---|
| کلید اصلی | `id` — UUID برای موجودیت‌های عمومی (Plan, User, Invitation)، bigint identity برای داخلی |
| زمان | همهٔ زمان‌ها `timestamptz`؛ `timezone` صریح روی Plan |
| پول | عدد صحیح در واحد خرد (ریال/تومان) + `currency` صریح. **هرگز float.** |
| حذف | soft-delete برای موجودیت‌های دارای تاریخچه (Plan, Membership, Payment)؛ hard-delete فقط برای دادهٔ بی‌تاریخچه |
| Audit | هر تغییر حساس → رکورد `AuditLog` |
| Provenance | هر دادهٔ حساس به زمان → `source, provider, checked_at, recheck_due, verification_method, confidence, editor` |
| Token | invitation token و ticket secret فقط **hash** ذخیره می‌شوند |
| Tenancy | فعلاً single-tenant (یک پلتفرم)؛ `organization_id` روی Plan برای آینده |

---

## ۲. ERD — نمای کلی

```mermaid
erDiagram
    USER ||--o{ USER_PREFERENCE : has
    USER ||--o| TASTE_PROFILE : has
    USER ||--o{ PLAN : hosts
    USER ||--o{ PLAN_MEMBERSHIP : joins
    USER ||--o{ SOCIAL_CONNECTION : initiates
    USER ||--o{ USER_FEEDBACK : writes
    USER ||--o{ MEMORY : keeps
    USER ||--o{ NOTIFICATION : receives

    ORGANIZATION ||--o{ ORGANIZATION_MEMBER : has
    ORGANIZATION ||--o{ PLAN : owns
    ORGANIZATION_MEMBER }o--|| USER : is

    PLAN ||--o{ PLAN_STOP : contains
    PLAN ||--o{ PLAN_MEDIA : has
    PLAN ||--o{ PLAN_MEMBERSHIP : has
    PLAN ||--o{ JOIN_REQUEST : receives
    PLAN ||--o{ INVITATION : issues
    PLAN ||--o{ ORDER : sells
    PLAN ||--o{ PRICE_TIER : offers
    PLAN ||--o{ TICKET : issues
    PLAN ||--o{ CHECK_IN : records
    PLAN ||--o{ PLAN_REPORT : receives
    PLAN ||--o{ USER_FEEDBACK : collects
    PLAN }o--o| PLAN_LOCATION : at
    PLAN }o--o| PLAN_SCHEDULE : scheduled

    PLAN_STOP }o--o| CATALOG_ITEM : references
    CATALOG_ITEM ||--o{ VERIFICATION_RECORD : verified_by
    CATALOG_ITEM ||--o{ MEDIA_ASSET : illustrated_by
    CATALOG_ITEM }o--o| QUALITY_ASSESSMENT : assessed_by

    PLAN_MEMBERSHIP ||--o| TICKET : grants
    PLAN_MEMBERSHIP ||--o| CHECK_IN : checked_in
    ORDER }o--o| PRICE_TIER : for
    ORDER ||--o{ PAYMENT : paid_by
    ORDER ||--o| TICKET : fulfills

    DEVICE_AUTHORIZATION ||--o{ CHECK_IN : performs
    DEVICE_AUTHORIZATION ||--o{ CHECK_IN_ATTEMPT : logs
    PLAN_MEMBERSHIP ||--o{ CHECK_IN_ATTEMPT : attempts
    INVITE_SESSION }o--|| INVITATION : minted_from
    PLAN ||--o| CHECK_IN_SNAPSHOT : snapshots
    CREATOR }o--o| USER : represents
    ORGANIZER }o--o| USER : represents
    MEDIA_ASSET ||--o{ MEDIA_RIGHT : rights
    CATALOG_ITEM }o--o| DATA_SOURCE : sourced_from

    EDITORIAL_ARTICLE }o--o{ CATALOG_ITEM : mentions
    EDITORIAL_ARTICLE }o--o{ PLAN : inspires
    EDITORIAL_COLLECTION ||--o{ EDITORIAL_ARTICLE : groups
    EDITORIAL_COLLECTION }o--o{ PLAN : curates

    RECOMMENDATION_REQUEST ||--o{ RECOMMENDATION_IMPRESSION : produces
    RECOMMENDATION_IMPRESSION ||--o{ RECOMMENDATION_ACTION : leads_to

    MODERATION_REPORT }o--|| PLAN_REPORT : triaged_from
    AUDIT_LOG }o--|| USER : actor
```

---

## ۳. موجودیت‌ها — فیلدهای کلیدی

### 3.1 Identity & Profile

**User**
| فیلد | نوع | قاعده |
|---|---|---|
| id | uuid | PK |
| display_name | text | NOT NULL، ≤60 |
| email / phone | text | UNIQUE (case-insensitive)، حداقل یکی |
| auth_provider | text | local / oauth / otp |
| avatar_media_id | uuid | FK → MediaAsset، nullable |
| locale | text | پیش‌فرض `fa-IR` |
| status | text | active / suspended / deleted |
| created_at, updated_at | timestamptz | |

**UserPreference** — علایق صریح (World، بودجه، محدوده، همراهی). `consent_granted_at` الزامی.
**TasteProfile** — استخراج‌شده از رفتار با رضایت. `consent_granted_at`, `last_recomputed_at`, `confidence`. **بدون رضایت ساخته نمی‌شود.**

### 3.2 Plan (موجودیت مرکزی)

**Plan**
| فیلد | نوع | قاعده |
|---|---|---|
| id | uuid | PK |
| host_user_id | uuid | FK → User، NOT NULL |
| organization_id | uuid | FK → Organization، nullable (R8) |
| title | text | NOT NULL، ≤120 |
| summary | text | ≤280 |
| description | text | |
| mode | enum | onsite / online / hybrid |
| visibility | enum | public / private |
| price_model | enum | free / paid |
| join_policy | enum | open / approval / invite_only |
| status | enum | draft / pending_review / published / full / in_progress / completed / cancelled / archived |
| starts_at, ends_at | timestamptz | ends_at > starts_at |
| timezone | text | IANA، NOT NULL |
| capacity | int | NULL = نامحدود (تصمیم باز) |
| min_participants | int | nullable |
| currency | text | ISO 4217 |
| price_amount | bigint | واحد خرد؛ ۰ اگر free (قیمت پایه؛ tiers جدا) |
| fee_amount | bigint | کارمزد پلتفرم (snapshot) |
| tax_amount | bigint | مالیات (snapshot) |
| age_policy | jsonb | min/max/notes |
| accessibility_notes | text | |
| cancellation_policy | text | |
| rules | text | |
| published_at | timestamptz | nullable |
| created_at, updated_at | timestamptz | |

**PlanLocation** — `plan_id`, `label`, `address_public`, `address_exact` (مخفی تا مجاز), `lat`, `lng`, `visibility_rule`, `meeting_point_notes`.
**PlanSchedule** — برای Recurring (آینده): `rrule`, `exceptions`.
**PlanStop** — `plan_id`, `order_index`, `catalog_item_id` (nullable), `custom_title`, `starts_at`, `duration_min`, `notes`.
**PlanMedia** — `plan_id`, `media_asset_id`, `role` (cover/gallery)، `order_index`.
**PriceTier** — `plan_id`, `name`, `amount`, `currency`, `capacity_allocation` (nullable), `description`, `order_index`. برای Planهای Paid با چند نوع بلیت. اگر Plan یک قیمت دارد، یک tier پیش‌فرض ساخته می‌شود.
**PlanParticipant** — نمای خواندنی (view) از `PlanMembership` برای فهرست شرکت‌کنندگان با field-filter؛ موجودیت مستقل ذخیره نمی‌شود.

### 3.3 Membership & Invitation

**PlanMembership**
| فیلد | قاعده |
|---|---|
| plan_id, user_id | FK؛ **UNIQUE فعال** روی (plan_id, user_id) |
| role | participant / co_host / staff |
| status | requested / approved / confirmed / checked_in / attended / rejected / cancelled / refunded / no_show |
| source | open / approval / invitation / host_assigned / comped |
| comped_reason | text، **الزامی اگر source=comped**؛ با audit |
| joined_at, cancelled_at | |
| attendance_status | جدا از status |

**JoinRequest** — `plan_id`, `user_id`, `status` (pending/approved/rejected/withdrawn/expired), `decided_by`, `decided_at`, `expires_at`.
**Invitation**
| فیلد | قاعده |
|---|---|
| plan_id | FK |
| created_by | FK → User |
| token_hash | **فقط hash**، UNIQUE |
| scope | view_only / join / join_and_pay / host_assigned |
| max_uses | int |
| uses_count | int، ≤ max_uses |
| expires_at | timestamptz |
| revoked_at | nullable |

**InviteSession** — نشست scoped که از یک Invitation معتبر mint می‌شود تا مهمان بتواند بعد از پذیرش، Plan خصوصی را ببیند. `id`, `invitation_id`, `plan_id`, `session_hash` (فقط hash), `scope`, `expires_at`, `revoked_at`. **HttpOnly cookie؛ هرگز در URL بعد از mint.**
**AvailabilityResponse** — `plan_id`, `user_id` (nullable برای مهمان), `guest_token_hash` (**فقط hash**، plan-scoped، expiring), `response` (in/maybe/out), `created_at`. **rate-limited.**
**Vote** — `plan_id`, `option_id`, `user_id`/`guest_token_hash`, `choice`. **rate-limited.**

### 3.4 Commerce

**Order**
| فیلد | قاعده |
|---|---|
| id, plan_id, user_id | |
| price_tier_id | FK → PriceTier، nullable (Plan تک‌قیمتی) |
| status | created / held / awaiting_payment / paid / fulfilled / failed / expired / cancelled / reconciliation_required / refunded / partially_refunded |
| amount, currency | snapshot قیمت در زمان سفارش |
| fee_amount, tax_amount | snapshot |
| idempotency_key | UNIQUE |
| hold_expires_at | timestamptz |
| created_at, updated_at | |

**Payment**
| فیلد | قاعده |
|---|---|
| order_id | FK |
| provider | text |
| provider_reference | **UNIQUE** |
| amount, currency | باید با Order مطابق باشد |
| status | pending / verified / partially_refunded / refunded / failed / expired / cancelled / disputed |
| idempotency_key | UNIQUE |
| verified_at | فقط server-side |
| refunded_amount | bigint |
| raw_payload_hash | برای audit، بدون دادهٔ حساس |

**Ticket** — `plan_id`, `membership_id`, `order_id` (**nullable** — Plan رایگان ticket ندارد)، `credential_hash` (برای اعتبارسنجی آنلاین), `signed_credential` (payload امضاشدهٔ Ed25519 برای اعتبارسنجی آفلاین), `status` (issued/checked_in/cancelled/refunded/revoked), `issued_at`.
**CheckIn** — `plan_id`, `membership_id` (**NOT NULL** — مسیر رایگان و پولی هر دو), `ticket_id` (**nullable**), `checked_in_by`, `checked_in_at`, `method` (online/offline), `device_authorization_id` (nullable), `synced_at` (nullable — برای اسکن آفلاین). **یک CheckIn معتبر per membership** (`||--o|`). اسکن تکراری رکورد دوم نمی‌سازد؛ در `CheckInAttempt` ثبت می‌شود.
**CheckInAttempt** — `plan_id`, `membership_id`, `device_authorization_id`, `attempted_at`, `result` (valid/duplicate/invalid), `raw_credential_ref`. برای audit اسکن‌های تکراری و reconcile چند دستگاه.

> **مسیر check-in رایگان:** Plan رایگان Ticket ندارد؛ CheckIn مستقیماً به `membership_id` وصل می‌شود. مسیر پولی هم `membership_id` دارد و هم `ticket_id`. این تفکیک، non-negotiable #2 (تجربهٔ رایگان هم‌ارز) را قابل پیاده‌سازی می‌کند.

**DeviceAuthorization** — `id`, `plan_id`, `staff_user_id`, `device_public_key` (Ed25519), `authorized_by`, `authorized_at`, `expires_at`, `revoked_at`. برای اسکنر آفلاین: دستگاه مجاز، کلید عمومی، snapshot.
**CheckInSnapshot** — `plan_id`, `generated_at`, `guest_list_hash`, `credential_set_hash`, `expires_at`. برای prefetch قبل رویداد.

### 3.5 Catalog & Editorial

**CatalogItem** — `type` (place/event/route/idea/guide), `slug`, `title`, `description`, `location`, `attributes` (jsonb), `status` (draft/verified/published/needs_review/suspended).
**VerificationRecord** — `catalog_item_id`, `source`, `provider`, `checked_at`, `recheck_due`, `method`, `confidence`, `editor_id`, `notes`.
**DataSource** — `id`, `name`, `type` (official_site/phone/field_visit/partner), `reliability`, `contact`, `notes`. منبع قابل استفادهٔ مجدد برای VerificationRecord.
**MediaAsset** — `url`, `type`, `width`, `height`, `photographer`, `license`, `source_url`, `rights_status`.
**MediaRight** — `media_asset_id`, `right_type` (owned/licensed/editorial_use), `holder`, `expires_at`, `evidence_url`. برای اثبات حقوق تصویر.
**QualityAssessment** — `catalog_item_id`, `rubric_scores` (jsonb), `assessed_by`, `assessed_at`, `evidence`.
**EditorialArticle** — `slug`, `title`, `body`, `author_id`, `status`, `published_at`, `cta_plan_id`.
**EditorialCollection (Edit)** — مجموعهٔ مقاله/پلن.
**Creator** — `id`, `user_id` (nullable), `display_name`, `bio`, `media_ids`, `status`. برای هنرمند/خالق تجربه (R8).
**Organizer** — `id`, `user_id`, `display_name`, `verification_tier`, `bio`, `status`. برگزارکنندهٔ حرفه‌ای (R8).
**Organization** — `id`, `name`, `slug`, `owner_user_id`, `status`. (R8)
**OrganizationMember** — `organization_id`, `user_id`, `role` (owner/admin/staff), `granted_at`.

### 3.6 Taste, Memory, Social

**UserFeedback** — `plan_id`, `user_id`, `rating`, `private_note`, `tags`, `created_at`. **خصوصی.**
**Memory** — `user_id`, `plan_id`, `note`, `media_ids`, `visibility` (private فقط در MVP), `created_at`.
**SocialConnection** — `requester_id`, `addressee_id`, `status` (pending/accepted/declined/blocked), `created_at`. **فقط با consent دوطرفه Active.**

### 3.7 Trust, Ops, Analytics

**PlanReport** — `plan_id`, `reporter_id` (مخفی از Host), `category`, `description`, `status`.
**ModerationReport** — `source_report_id`, `action`, `moderator_id`, `reason`, `created_at`.
**Notification** — `user_id`, `type`, `payload`, `read_at`, `channel`.
**AuditLog** — `actor_id`, `action`, `entity_type`, `entity_id`, `before`, `after`, `reason`, `at`.
**RecommendationRequest / Impression / Action** — برای سنجش و توضیح‌پذیری.
**AIOutputAudit** — `model`, `provider`, `prompt_version`, `evidence_ids`, `output`, `validation_status`, `cost`, `at`.

---

## ۴. Invariants — کجا اعمال می‌شوند

| # | Invariant | لایهٔ اعمال | تست |
|---|---|---|---|
| I1 | ظرفیت هرگز منفی یا بیش از حد | DB constraint + transaction | concurrent join |
| I2 | یک membership فعال per (plan,user) | partial unique index (Postgres) | duplicate join |
| I3 | Paid membership فقط با payment verified **یا comped با دلیل+audit** | app + FK به payment | forged redirect؛ comped بدون دلیل |
| I4 | Free membership بدون payment | app | free join |
| I5 | Invitation revoked/expired بی‌اثر | app + query filter | revoke race |
| I6 | Private Plan در search/sitemap/preview نیست | query layer + index | leak test |
| I7 | آدرس دقیق Private مخفی تا مجاز | field-level visibility | API test |
| I8 | Cancelled/Completed join نمی‌پذیرد | state machine guard | join on cancelled |
| I9 | Check-in فقط برای membership معتبر همان Plan (با یا بدون ticket) | app + composite FK | wrong-plan scan؛ free check-in |
| I10 | SocialConnection فقط با consent دوطرفه | app | unilateral attempt |
| I11 | Impression ≠ join ≠ attendance | analytics schema | event audit |
| I12 | Host نمی‌تواند payment را verify کند | authz | role test |
| I13 | تغییرات حساس audit می‌شوند | app + trigger | audit coverage |
| I14 | Guest write (vote/availability/report) rate-limited و token-bound | app + rate limiter | ballot stuffing |
| I15 | InviteSession فقط از Invitation معتبر mint می‌شود و plan-scoped است | app | private leak by UUID |

> **قاعده:** هر invariant که DB بتواند اعمال کند، **در DB** اعمال می‌شود؛ app فقط لایهٔ UX و پیام خطاست.

---

## ۵. مدل Provenance (دادهٔ حساس به زمان)

هر دادهٔ حساس (ساعت کاری، قیمت، ظرفیت، آدرس، مسیر) باید بتواند به این سؤال پاسخ دهد:
**«این را از کجا می‌دانی، کِی چک کردی، چقدر مطمئنی، کِی باید دوباره چک شود؟»**

```
VerificationRecord
├── source          (منبع: سایت رسمی، تماس تلفنی، بازدید میدانی)
├── provider        (نام منبع/سازمان)
├── checked_at      (زمان بررسی)
├── recheck_due     (زمان بازبینی بعدی)
├── method          (verified / host_reported / editorial / estimate)
├── confidence      (high / medium / low)
├── editor_id       (چه کسی تأیید کرد)
└── history[]       (تغییرات قبلی)
```

**نمایش در UI:** `تأییدشده` (Sage) / `ثبت‌شده توسط برگزارکننده` (خنثی) / `تخمینی` (خنثی + توضیح). هرگز دادهٔ قدیمی به‌عنوان تازه نمایش داده نشود.

---

## ۶. معیار موفقیت این سند

- [ ] هر موجودیت از `PROJECT_KNOWLEDGE.md` §6 در ERD حاضر باشد.
- [ ] هر invariant یک لایهٔ اعمال و یک تست داشته باشد.
- [ ] مدل Provenance برای همهٔ دادهٔ حساس به زمان قابل اعمال باشد.
- [ ] هیچ موجودیتی non-negotiable را نقض نکند (مثلاً feed عمومی، live location).
- [ ] مسیر مهاجرت از «هیچ» به این مدل در R1 قابل اجرا باشد.

---

## ۷. سؤالات باز

| # | سؤال | اثر |
|---|---|---|
| Q1 | موتور دیتابیس؟ (Postgres پیشنهاد) | نوع داده، constraint، RLS |
| Q2 | Capacity نامحدود مجاز است؟ | nullable capacity، UX |
| Q3 | Recurring Plan در MVP؟ | PlanSchedule |
| Q4 | Memory فقط private است یا اشتراکی؟ | visibility model |
| Q5 | Retention Plan تکمیل‌شده (۱۲ ماه پیشنهاد) | soft-delete policy |
