# ۰۲ — طراحی فیزیکی دیتابیس (Physical Database Design)

> **PlanChie? · نسخه ۱.۰ · ۲۰۲۶-۱۱-۲۹**
> وضعیت: **Accepted** — مبنای R1 migration
> ADR: 0002 · مدل منطقی: `docs/blueprint/02-domain-model-erd.md`

> این سند **DDL مرجع** است. نام دقیق ستون‌ها و ایندکس‌ها در migrationهای R1 پیاده می‌شود.
> هر تغییر schema باید با این سند هم‌تراز باشد.

---

## ۱. قواعد عمومی

| قاعده | پیاده‌سازی |
|---|---|
| PK | `uuid DEFAULT gen_random_uuid()` برای موجودیت عمومی؛ `bigint GENERATED ALWAYS AS IDENTITY` برای جدول‌های پرحجم داخلی (AuditLog, Impression) |
| زمان | `timestamptz NOT NULL DEFAULT now()` |
| پول | `bigint` (واحد خرد) + `currency char(3)` |
| حذف | `deleted_at timestamptz NULL` (soft) |
| نسخه‌بندی | `created_at`, `updated_at` |
| نام‌گذاری | snake_case، جدول جمع یا مفرد یکدست (مفرد) |
| enum | `text` + `CHECK` (نه `ENUM` type — مهاجرت آسان‌تر) |

---

## ۲. Extensionها

```sql
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;      -- برای email
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_cron;
```

> **پیش‌نیاز hosting:** `vector` و `pg_cron` باید روی provider انتخابی قابل نصب باشند (در R1 تأیید می‌شود). اگر `pg_cron` نبود، زمان‌بندی به pg-boss منتقل می‌شود.

---

## ۳. Identity

```sql
CREATE TABLE "user" (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_hash      text UNIQUE,              -- hash شماره، نه خام
  phone_enc       bytea,                    -- رمزنگاری‌شده برای بازیابی
  email           citext UNIQUE,
  display_name    text,
  avatar_url      text,
  locale          text NOT NULL DEFAULT 'fa-IR',
  status          text NOT NULL DEFAULT 'active'
                  CHECK (status IN ('active','suspended','deleted')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz
);

CREATE TABLE session (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  session_hash    text NOT NULL UNIQUE,     -- فقط hash
  user_agent      text,
  ip_hash         text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  last_seen_at    timestamptz NOT NULL DEFAULT now(),
  expires_at      timestamptz NOT NULL,
  revoked_at      timestamptz
);
CREATE INDEX ON session (user_id) WHERE revoked_at IS NULL;

CREATE TABLE otp_challenge (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier_hash text NOT NULL,            -- hash شماره/ایمیل
  otp_hash        text NOT NULL,            -- فقط hash
  attempts        int NOT NULL DEFAULT 0,
  expires_at      timestamptz NOT NULL,
  consumed_at     timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON otp_challenge (identifier_hash) WHERE consumed_at IS NULL;

CREATE TABLE user_preference (
  user_id         uuid PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  worlds          text[] NOT NULL DEFAULT '{}',
  budget_band     text,                     -- free/low/mid/high
  distance_band   text,                     -- near/city/anywhere
  interests       text[] NOT NULL DEFAULT '{}',
  updated_at      timestamptz NOT NULL DEFAULT now()
);
```

---

## ۴. Plan

```sql
CREATE TABLE plan (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  host_user_id    uuid NOT NULL REFERENCES "user"(id),
  organization_id uuid REFERENCES organization(id),
  title           text NOT NULL,
  description     text,
  -- ابعاد مستقل
  delivery_mode   text NOT NULL DEFAULT 'onsite'
                  CHECK (delivery_mode IN ('onsite','online','hybrid')),
  visibility      text NOT NULL DEFAULT 'public'
                  CHECK (visibility IN ('public','private')),
  price_model     text NOT NULL DEFAULT 'free'
                  CHECK (price_model IN ('free','paid')),
  join_policy     text NOT NULL DEFAULT 'open'
                  CHECK (join_policy IN ('open','approval','invite_only')),
  host_model      text NOT NULL DEFAULT 'individual'
                  CHECK (host_model IN ('individual','organizer','organization')),
  format          text NOT NULL DEFAULT 'one_time'
                  CHECK (format IN ('one_time','recurring')),
  -- lifecycle
  status          text NOT NULL DEFAULT 'draft'
                  CHECK (status IN ('draft','pending_review','published','full',
                                    'in_progress','completed','cancelled','archived')),
  -- قیمت
  currency        char(3) NOT NULL DEFAULT 'IRR',
  price_amount    bigint NOT NULL DEFAULT 0 CHECK (price_amount >= 0),
  fee_amount      bigint NOT NULL DEFAULT 0,
  tax_amount      bigint NOT NULL DEFAULT 0,
  -- ظرفیت (NULL = نامحدود، D5)
  capacity        int CHECK (capacity IS NULL OR capacity > 0),
  capacity_unlimited_confirmed_by uuid REFERENCES "user"(id),  -- D5: نامحدود پولی نیاز به تأیید صریح
  -- شمارندهٔ صندلی (منبع حقیقت ظرفیت؛ شامل holdها)
  seats_taken     int NOT NULL DEFAULT 0 CHECK (seats_taken >= 0),
  timezone        text NOT NULL DEFAULT 'Asia/Tehran',        -- IANA
  CHECK (capacity IS NULL OR seats_taken <= capacity),
  -- نمایش
  show_participants boolean NOT NULL DEFAULT false,  -- D7
  world           text,
  tags            text[] NOT NULL DEFAULT '{}',
  age_policy      jsonb,
  accessibility   jsonb,
  published_at    timestamptz,
  starts_at       timestamptz,
  ends_at         timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz
);

-- ایندکس‌های Discover
CREATE INDEX plan_public_published ON plan (starts_at)
  WHERE visibility = 'public' AND status = 'published' AND deleted_at IS NULL;
CREATE INDEX plan_world ON plan (world) WHERE status = 'published';
CREATE INDEX plan_host ON plan (host_user_id);
CREATE INDEX plan_tags ON plan USING gin (tags);
CREATE INDEX plan_title_trgm ON plan USING gin (title gin_trgm_ops);
```

### ۴.۱ ابعاد و ترکیب‌ها
- همهٔ ۱۲ ترکیب `visibility × price_model × join_policy` معتبرند (CHECK فقط مقادیر را محدود می‌کند، نه ترکیب).
- `capacity IS NULL` = نامحدود (D5)؛ Plan نامحدود هرگز `full` نمی‌شود (در application).

```sql
CREATE TABLE plan_location (
  plan_id         uuid PRIMARY KEY REFERENCES plan(id) ON DELETE CASCADE,
  label           text,
  address_public  text,
  address_exact   text,                     -- مخفی تا مجاز
  lat             numeric(9,6),
  lng             numeric(9,6),
  visibility_rule text NOT NULL DEFAULT 'after_join',
  meeting_notes   text
);

CREATE TABLE plan_schedule (
  plan_id         uuid PRIMARY KEY REFERENCES plan(id) ON DELETE CASCADE,
  rrule           text,                     -- برای recurring (R9)
  exceptions      jsonb
);

CREATE TABLE plan_stop (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id         uuid NOT NULL REFERENCES plan(id) ON DELETE CASCADE,
  order_index     int NOT NULL,
  catalog_item_id uuid REFERENCES catalog_item(id),
  custom_title    text,
  starts_at       timestamptz,
  duration_min    int,
  notes           text,
  UNIQUE (plan_id, order_index)
);

CREATE TABLE plan_media (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id         uuid NOT NULL REFERENCES plan(id) ON DELETE CASCADE,
  media_asset_id  uuid NOT NULL REFERENCES media_asset(id),
  role            text NOT NULL DEFAULT 'gallery'
                  CHECK (role IN ('cover','gallery')),
  order_index     int NOT NULL DEFAULT 0
);
-- فقط یک cover per plan
CREATE UNIQUE INDEX plan_media_one_cover ON plan_media (plan_id) WHERE role = 'cover';

CREATE TABLE price_tier (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id             uuid NOT NULL REFERENCES plan(id) ON DELETE CASCADE,
  name                text NOT NULL,
  amount              bigint NOT NULL CHECK (amount >= 0),
  currency            char(3) NOT NULL DEFAULT 'IRR',
  capacity_allocation int,
  description         text,
  order_index         int NOT NULL DEFAULT 0,
  UNIQUE (id, plan_id)          -- برای FK ترکیبی از order
);
```

---

## ۵. Membership & Invitation

```sql
CREATE TABLE plan_membership (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id         uuid NOT NULL REFERENCES plan(id) ON DELETE CASCADE,
  user_id         uuid NOT NULL REFERENCES "user"(id),
  status          text NOT NULL DEFAULT 'confirmed'
                  CHECK (status IN ('requested','approved','confirmed','checked_in',
                                    'attended','cancelled','refunded','no_show','rejected','withdrawn','expired')),
  source          text NOT NULL DEFAULT 'open'
                  CHECK (source IN ('open','approval','invitation','host_assigned','comped')),
  comped_reason   text,                     -- الزامی اگر source=comped
  order_id        uuid REFERENCES "order"(id),  -- I3: پیوند به پرداخت برای Plan پولی
  joined_at       timestamptz NOT NULL DEFAULT now(),
  cancelled_at    timestamptz,
  CHECK (source <> 'comped' OR comped_reason IS NOT NULL)
);

-- I2: یک membership فعال per (plan,user)
-- توجه: attended/no_show وضعیت‌های پایانی‌اند و اجازهٔ rejoin نمی‌دهند (در application هم چک می‌شود)
CREATE UNIQUE INDEX membership_one_active
  ON plan_membership (plan_id, user_id)
  WHERE status NOT IN ('cancelled','refunded','rejected','withdrawn','expired');

CREATE INDEX membership_plan_active ON plan_membership (plan_id)
  WHERE status IN ('confirmed','checked_in','attended');

CREATE TABLE join_request (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id         uuid NOT NULL REFERENCES plan(id) ON DELETE CASCADE,
  user_id         uuid NOT NULL REFERENCES "user"(id),
  status          text NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending','approved','rejected','withdrawn','expired')),
  message         text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  decided_at      timestamptz,
  decided_by      uuid REFERENCES "user"(id)
);
CREATE UNIQUE INDEX join_request_one_pending
  ON join_request (plan_id, user_id) WHERE status = 'pending';

CREATE TABLE invitation (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id         uuid NOT NULL REFERENCES plan(id) ON DELETE CASCADE,
  token_hash      text NOT NULL UNIQUE,     -- فقط hash
  scope           text NOT NULL DEFAULT 'join'
                  CHECK (scope IN ('view_only','join','join_and_pay','host_assigned')),
  max_uses        int NOT NULL DEFAULT 1,
  uses_count      int NOT NULL DEFAULT 0,
  expires_at      timestamptz,
  revoked_at      timestamptz,
  created_by      uuid NOT NULL REFERENCES "user"(id),
  created_at      timestamptz NOT NULL DEFAULT now(),
  CHECK (uses_count <= max_uses)
);

CREATE TABLE invite_session (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id   uuid NOT NULL REFERENCES invitation(id) ON DELETE CASCADE,
  plan_id         uuid NOT NULL REFERENCES plan(id) ON DELETE CASCADE,
  session_hash    text NOT NULL UNIQUE,
  scope           text NOT NULL,
  expires_at      timestamptz NOT NULL,
  revoked_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX invite_session_plan ON invite_session (plan_id) WHERE revoked_at IS NULL;
```

---

## ۶. Commerce

```sql
CREATE TABLE "order" (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id         uuid NOT NULL REFERENCES plan(id),
  user_id         uuid NOT NULL REFERENCES "user"(id),
  price_tier_id   uuid,
  -- FK ترکیبی: tier باید متعلق به همان plan باشد
  FOREIGN KEY (price_tier_id, plan_id) REFERENCES price_tier(id, plan_id),
  status          text NOT NULL DEFAULT 'created'
                  CHECK (status IN ('created','held','awaiting_payment','paid','fulfilled',
                                    'failed','expired','cancelled','reconciliation_required',
                                    'refunded','partially_refunded')),
  amount          bigint NOT NULL,
  currency        char(3) NOT NULL,
  fee_amount      bigint NOT NULL DEFAULT 0,
  tax_amount      bigint NOT NULL DEFAULT 0,
  idempotency_key text NOT NULL UNIQUE,
  hold_expires_at timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_user ON "order" (user_id);
CREATE INDEX order_plan_status ON "order" (plan_id, status);
-- holdهای زنده برای محاسبهٔ ظرفیت و reaper
CREATE INDEX order_live_holds ON "order" (plan_id, hold_expires_at)
  WHERE status IN ('held','awaiting_payment','reconciliation_required');

-- idempotency برای mutationهای مالی/عضویت
CREATE TABLE idempotency_record (
  key             text PRIMARY KEY,
  scope           text NOT NULL,            -- e.g. 'join','order','publish'
  response        jsonb,
  created_at      timestamptz NOT NULL DEFAULT now(),
  expires_at      timestamptz NOT NULL
);
CREATE INDEX idempotency_expiry ON idempotency_record (expires_at);

CREATE TABLE payment (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id            uuid NOT NULL REFERENCES "order"(id),
  provider            text NOT NULL,
  provider_reference  text NOT NULL UNIQUE,   -- idempotency در سطح provider
  amount              bigint NOT NULL,
  currency            char(3) NOT NULL,
  status              text NOT NULL DEFAULT 'pending'
                      CHECK (status IN ('pending','verified','failed','expired','cancelled',
                                        'refunded','partially_refunded','disputed')),
  verified_at         timestamptz,            -- فقط server-side
  raw_payload         jsonb,
  created_at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payment_order ON payment (order_id);

CREATE TABLE ticket (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id             uuid NOT NULL REFERENCES plan(id),
  membership_id       uuid NOT NULL REFERENCES plan_membership(id),
  order_id            uuid REFERENCES "order"(id),   -- nullable (free ندارد)
  credential_hash     text NOT NULL,                 -- آنلاین
  signed_credential   text NOT NULL,                 -- آفلاین (Ed25519)
  status              text NOT NULL DEFAULT 'issued'
                      CHECK (status IN ('issued','checked_in','cancelled','refunded','revoked')),
  issued_at           timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ticket_membership ON ticket (membership_id);
```

---

## ۷. Check-in

```sql
CREATE TABLE device_authorization (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id             uuid NOT NULL REFERENCES plan(id) ON DELETE CASCADE,
  staff_user_id       uuid NOT NULL REFERENCES "user"(id),
  device_public_key   text NOT NULL,          -- Ed25519
  authorized_by       uuid NOT NULL REFERENCES "user"(id),
  authorized_at       timestamptz NOT NULL DEFAULT now(),
  expires_at          timestamptz NOT NULL,
  revoked_at          timestamptz
);

CREATE TABLE check_in (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id                 uuid NOT NULL REFERENCES plan(id),
  membership_id           uuid NOT NULL REFERENCES plan_membership(id),
  ticket_id               uuid REFERENCES ticket(id),   -- nullable (free)
  checked_in_by           uuid NOT NULL REFERENCES "user"(id),
  checked_in_at           timestamptz NOT NULL DEFAULT now(),
  method                  text NOT NULL DEFAULT 'online'
                          CHECK (method IN ('online','offline')),
  device_authorization_id uuid REFERENCES device_authorization(id),
  synced_at               timestamptz
);
-- I9: یک check-in معتبر per membership
CREATE UNIQUE INDEX check_in_one_per_membership ON check_in (membership_id);

CREATE TABLE check_in_attempt (
  id                      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  plan_id                 uuid NOT NULL,
  membership_id           uuid,
  device_authorization_id uuid,
  attempted_at            timestamptz NOT NULL DEFAULT now(),
  result                  text NOT NULL CHECK (result IN ('valid','duplicate','invalid')),
  raw_credential_ref      text
);
CREATE INDEX check_in_attempt_plan ON check_in_attempt (plan_id, attempted_at);

CREATE TABLE check_in_snapshot (
  plan_id             uuid PRIMARY KEY REFERENCES plan(id) ON DELETE CASCADE,
  generated_at        timestamptz NOT NULL DEFAULT now(),
  guest_list_hash     text NOT NULL,
  credential_set_hash text NOT NULL,
  expires_at          timestamptz NOT NULL
);
```

---

## ۸. Discovery & Catalog

```sql
CREATE TABLE catalog_item (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type            text NOT NULL CHECK (type IN ('place','event','route','idea','guide')),
  slug            text NOT NULL UNIQUE,
  title           text NOT NULL,
  description     text,
  location        jsonb,
  attributes      jsonb NOT NULL DEFAULT '{}',
  status          text NOT NULL DEFAULT 'draft'
                  CHECK (status IN ('draft','verified','published','needs_review','suspended')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX catalog_type_status ON catalog_item (type, status);
CREATE INDEX catalog_title_trgm ON catalog_item USING gin (title gin_trgm_ops);

CREATE TABLE verification_record (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  catalog_item_id uuid NOT NULL REFERENCES catalog_item(id) ON DELETE CASCADE,
  source          text NOT NULL,
  provider        text,
  checked_at      timestamptz NOT NULL,
  recheck_due     timestamptz,
  method          text,
  confidence      numeric(3,2),
  editor_id       uuid REFERENCES "user"(id),
  notes           text
);
CREATE INDEX verification_recheck ON verification_record (recheck_due)
  WHERE recheck_due IS NOT NULL;

CREATE TABLE data_source (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name            text NOT NULL,
  type            text NOT NULL,
  reliability     numeric(3,2),
  contact         text,
  notes           text
);

CREATE TABLE media_asset (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  url             text NOT NULL,
  type            text NOT NULL,
  width           int, height int,
  photographer    text,
  license         text,
  source_url      text,
  rights_status   text NOT NULL DEFAULT 'unknown'
);

CREATE TABLE media_right (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  media_asset_id  uuid NOT NULL REFERENCES media_asset(id) ON DELETE CASCADE,
  right_type      text NOT NULL,
  holder          text,
  expires_at      timestamptz,
  evidence_url    text
);

CREATE TABLE quality_assessment (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  catalog_item_id uuid NOT NULL REFERENCES catalog_item(id) ON DELETE CASCADE,
  rubric_scores   jsonb NOT NULL,
  assessed_by     uuid REFERENCES "user"(id),
  assessed_at     timestamptz NOT NULL DEFAULT now(),
  evidence        text
);
```

---

## ۹. Editorial

```sql
CREATE TABLE editorial_article (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug            text NOT NULL UNIQUE,
  title           text NOT NULL,
  body            text,
  author_id       uuid REFERENCES "user"(id),
  status          text NOT NULL DEFAULT 'draft'
                  CHECK (status IN ('draft','pending_review','published','archived')),
  published_at    timestamptz,
  cta_plan_id     uuid REFERENCES plan(id)
);

CREATE TABLE editorial_collection (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug            text NOT NULL UNIQUE,
  title           text NOT NULL,
  status          text NOT NULL DEFAULT 'draft'
);
```

---

## ۱۰. Taste, Memory, Social, Trust

```sql
CREATE TABLE taste_profile (
  user_id         uuid PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  consent         boolean NOT NULL DEFAULT false,
  signals         jsonb NOT NULL DEFAULT '{}',
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE memory (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  plan_id         uuid REFERENCES plan(id),
  note            text,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE user_feedback (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES "user"(id),
  plan_id         uuid NOT NULL REFERENCES plan(id),
  rating          int CHECK (rating BETWEEN 1 AND 5),
  comment         text,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE social_connection (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id    uuid NOT NULL REFERENCES "user"(id),
  addressee_id    uuid NOT NULL REFERENCES "user"(id),
  status          text NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending','accepted','declined','blocked')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  CHECK (requester_id <> addressee_id)
);
CREATE UNIQUE INDEX social_pair ON social_connection
  (least(requester_id, addressee_id), greatest(requester_id, addressee_id));

CREATE TABLE plan_report (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id         uuid NOT NULL REFERENCES plan(id),
  reporter_id     uuid REFERENCES "user"(id),   -- nullable برای مهمان
  reason          text NOT NULL,
  details         text,
  status          text NOT NULL DEFAULT 'open',
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE moderation_report (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_report_id  uuid REFERENCES plan_report(id),
  action          text NOT NULL,
  actor_id        uuid NOT NULL REFERENCES "user"(id),
  notes           text,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE availability_response (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id         uuid NOT NULL REFERENCES plan(id) ON DELETE CASCADE,
  user_id         uuid REFERENCES "user"(id),          -- nullable برای مهمان
  guest_token_hash text,                                -- فقط hash، plan-scoped، expiring
  response        text NOT NULL CHECK (response IN ('in','maybe','out')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  CHECK (user_id IS NOT NULL OR guest_token_hash IS NOT NULL)
);
CREATE UNIQUE INDEX availability_one_per_user ON availability_response (plan_id, user_id)
  WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX availability_one_per_guest ON availability_response (plan_id, guest_token_hash)
  WHERE guest_token_hash IS NOT NULL;

CREATE TABLE vote (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id         uuid NOT NULL REFERENCES plan(id) ON DELETE CASCADE,
  option_id       text NOT NULL,
  user_id         uuid REFERENCES "user"(id),
  guest_token_hash text,
  choice          text NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CHECK (user_id IS NOT NULL OR guest_token_hash IS NOT NULL)
);
CREATE UNIQUE INDEX vote_one_per_user_option ON vote (plan_id, option_id, user_id)
  WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX vote_one_per_guest_option ON vote (plan_id, option_id, guest_token_hash)
  WHERE guest_token_hash IS NOT NULL;

CREATE TABLE guest_token (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash      text NOT NULL UNIQUE,
  plan_id         uuid NOT NULL REFERENCES plan(id) ON DELETE CASCADE,
  scope           text NOT NULL DEFAULT 'vote',
  max_uses        int NOT NULL DEFAULT 1 CHECK (max_uses > 0),
  uses_count      int NOT NULL DEFAULT 0 CHECK (uses_count <= max_uses),
  expires_at      timestamptz NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE notification (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id         uuid NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  type            text NOT NULL,
  payload         jsonb NOT NULL DEFAULT '{}',
  channel         text NOT NULL DEFAULT 'in_app',
  status          text NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending','sent','failed','read')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  sent_at         timestamptz
);
CREATE INDEX notification_user ON notification (user_id, created_at DESC);

CREATE TABLE ai_output_audit (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id         uuid REFERENCES "user"(id),
  feature         text NOT NULL,
  prompt_hash     text NOT NULL,
  model           text NOT NULL,
  output          jsonb,
  user_decision   text,                     -- accepted/rejected/edited
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE audit_log (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id        uuid REFERENCES "user"(id),
  action          text NOT NULL,
  entity_type     text NOT NULL,
  entity_id       uuid,
  before          jsonb,
  after           jsonb,
  ip_hash         text,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_entity ON audit_log (entity_type, entity_id);
CREATE INDEX audit_created ON audit_log (created_at);
```

### ۱۰.۱ Triggerهای invariant (I3، I13)

```sql
-- I3: membership پولی فقط با order fulfilled (یا comped با دلیل)
CREATE OR REPLACE FUNCTION assert_paid_membership() RETURNS trigger AS $$
DECLARE plan_price text; ord_status text;
BEGIN
  SELECT price_model INTO plan_price FROM plan WHERE id = NEW.plan_id;
  IF plan_price = 'paid'
     AND NEW.status IN ('confirmed','checked_in','attended')
     AND NEW.source <> 'comped' THEN
    IF NEW.order_id IS NULL THEN
      RAISE EXCEPTION 'paid membership requires order_id';
    END IF;
    SELECT status INTO ord_status FROM "order" WHERE id = NEW.order_id;
    IF ord_status NOT IN ('paid','fulfilled') THEN
      RAISE EXCEPTION 'paid membership requires paid/fulfilled order, got %', ord_status;
    END IF;
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

-- توجه: CONSTRAINT TRIGGER از column list پشتیبانی نمی‌کند؛ UPDATE بدون OF.
CREATE CONSTRAINT TRIGGER trg_paid_membership
  AFTER INSERT OR UPDATE ON plan_membership
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION assert_paid_membership();

-- I13: audit خودکار برای گذارهای حساس
CREATE OR REPLACE FUNCTION audit_sensitive() RETURNS trigger AS $$
BEGIN
  INSERT INTO audit_log (actor_id, action, entity_type, entity_id, before, after)
  VALUES (current_setting('app.actor_id', true)::uuid,
          TG_TABLE_NAME || '.' || TG_OP,
          TG_TABLE_NAME, NEW.id,
          to_jsonb(OLD), to_jsonb(NEW));
  RETURN NEW;
END $$ LANGUAGE plpgsql;

-- روی جدول‌های حساس اعمال می‌شود (migration R1):
-- plan (status), plan_membership (status), "order" (status), payment (status), ticket (status)
```

> **`app.actor_id`:** هر transaction قبل از mutation با `SET LOCAL app.actor_id = '<uuid>'` تنظیم می‌شود تا audit actor داشته باشد.

> **ترتیب migration:** این DDL منطقی است، نه ترتیبی. چند FK به جدول‌هایی اشاره می‌کنند که بعداً تعریف می‌شوند (`plan→organization`، `plan_stop→catalog_item`، `plan_membership→"order"`، `catalog_item_embedding→catalog_item`). در R1، migrationها باید به ترتیب وابستگی ساخته شوند (یا FKها با `ALTER TABLE ... ADD CONSTRAINT` بعد از ساخت همهٔ جدول‌ها اضافه شوند).

---

## ۱۱. Recommendation & Vector

```sql
CREATE TABLE plan_embedding (
  plan_id         uuid PRIMARY KEY REFERENCES plan(id) ON DELETE CASCADE,
  embedding       vector(1024) NOT NULL,
  model_version   text NOT NULL,
  source_hash     text NOT NULL,
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX plan_embedding_hnsw ON plan_embedding
  USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);

-- ردیف فقط وقتی وجود دارد که consent=true باشد (وجود ردیف = consent).
-- withdraw → DELETE + recompute group. ستون consent لازم نیست.
CREATE TABLE user_embedding (
  user_id         uuid PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  embedding       vector(1024) NOT NULL,
  model_version   text NOT NULL,
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX user_embedding_hnsw ON user_embedding
  USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);

CREATE TABLE group_embedding (
  plan_id         uuid PRIMARY KEY REFERENCES plan(id) ON DELETE CASCADE,
  embedding       vector(1024) NOT NULL,
  member_count    int NOT NULL,
  computed_at     timestamptz NOT NULL DEFAULT now()
);

-- وکتور تجربه/مکان/مسیر (CatalogItem) — «هر رویداد»
CREATE TABLE catalog_item_embedding (
  catalog_item_id uuid PRIMARY KEY REFERENCES catalog_item(id) ON DELETE CASCADE,
  embedding       vector(1024) NOT NULL,
  model_version   text NOT NULL,
  source_hash     text NOT NULL,
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX catalog_embedding_hnsw ON catalog_item_embedding
  USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);

-- read-model ریکامندر: denormalized، event-maintained، برای hard-filter + ANN در یک ماژول
CREATE TABLE recommendation_candidate (
  plan_id         uuid PRIMARY KEY REFERENCES plan(id) ON DELETE CASCADE,
  embedding       vector(1024) NOT NULL,
  -- ستون‌های فیلتر سخت (denormalized از Plan/Membership)
  visibility      text NOT NULL,
  status          text NOT NULL,
  starts_at       timestamptz,
  ends_at         timestamptz,
  price_amount    bigint NOT NULL,
  currency        char(3) NOT NULL,
  world           text,
  lat             numeric(9,6),
  lng             numeric(9,6),
  capacity        int,
  seats_taken     int NOT NULL,
  age_min         int,
  age_max         int,
  accessibility   jsonb,
  quality_score   numeric(4,3),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX rec_candidate_hnsw ON recommendation_candidate
  USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);
CREATE INDEX rec_candidate_filter ON recommendation_candidate
  (visibility, status, starts_at) WHERE visibility = 'public' AND status = 'published';

CREATE TABLE recommendation_request (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid REFERENCES "user"(id),
  guest_context   jsonb,
  surface         text NOT NULL,
  ranker_version  text NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE recommendation_impression (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  request_id      uuid NOT NULL REFERENCES recommendation_request(id) ON DELETE CASCADE,
  plan_id         uuid NOT NULL REFERENCES plan(id),
  position        int NOT NULL,
  score           numeric(6,4),
  explanation     jsonb,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX impression_request ON recommendation_impression (request_id);

CREATE TABLE recommendation_action (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  impression_id   bigint NOT NULL REFERENCES recommendation_impression(id) ON DELETE CASCADE,
  action          text NOT NULL CHECK (action IN ('opened','saved','joined','hidden','reported')),
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE ranker_config (
  version         text PRIMARY KEY,
  weights         jsonb NOT NULL,
  active          boolean NOT NULL DEFAULT false,
  created_at      timestamptz NOT NULL DEFAULT now()
);
```

---

## ۱۲. Organizer

```sql
CREATE TABLE organization (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name            text NOT NULL,
  slug            text NOT NULL UNIQUE,
  owner_user_id   uuid NOT NULL REFERENCES "user"(id),
  status          text NOT NULL DEFAULT 'active'
);

CREATE TABLE organization_member (
  organization_id uuid NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
  user_id         uuid NOT NULL REFERENCES "user"(id),
  role            text NOT NULL CHECK (role IN ('owner','admin','staff')),
  granted_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, user_id)
);

CREATE TABLE organizer (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid REFERENCES "user"(id),
  display_name    text NOT NULL,
  verification_tier text NOT NULL DEFAULT 'basic',
  bio             text,
  status          text NOT NULL DEFAULT 'active'
);

CREATE TABLE creator (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid REFERENCES "user"(id),
  display_name    text NOT NULL,
  bio             text,
  status          text NOT NULL DEFAULT 'active'
);
```

---

## ۱۳. پارتیشن‌بندی (مقیاس)

| جدول | استراتژی | آستانه |
|---|---|---|
| `audit_log` | RANGE بر `created_at` (ماهانه) | > 10M ردیف |
| `recommendation_impression` | RANGE بر `created_at` (ماهانه) | > 50M ردیف |
| `check_in_attempt` | RANGE بر `attempted_at` | > 10M ردیف |
| `notification` | RANGE بر `created_at` | > 10M ردیف |

> پارتیشن‌بندی در v1 لازم نیست؛ schema آماده است تا بدون migration دردناک اضافه شود.

---

## ۱۴. ایندکس‌های کلیدی (خلاصه)

| جدول | ایندکس | هدف |
|---|---|---|
| plan | partial (public+published) | Discover |
| plan | gin(tags), gin(title trgm) | فیلتر/جستجو |
| plan_membership | partial unique active | I2 |
| invitation | unique token_hash | lookup |
| payment | unique provider_reference | idempotency |
| check_in | unique membership | I9 |
| plan_embedding | hnsw | ANN |
| user_embedding | hnsw | ANN |
| catalog_item_embedding | hnsw | ANN تجربه‌ها |
| recommendation_candidate | hnsw + partial filter | ANN + hard filter |
| order | partial live_holds | ظرفیت |
| plan_media | partial one_cover | یک cover |
| audit_log | (entity_type, entity_id) | audit query |

---

## ۱۵. معیار موفقیت این سند

- [ ] هر invariant (I1–I15) یک constraint، index، یا trigger دارد.
- [ ] I3 (پرداخت) با trigger `assert_paid_membership` تضمین می‌شود.
- [ ] I13 (audit) با trigger `audit_sensitive` تضمین می‌شود.
- [ ] ظرفیت با `seats_taken` (شامل hold) کنترل می‌شود — بدون overselling.
- [ ] هر جدول پرحجم مسیر پارتیشن دارد.
- [ ] هیچ token خامی ذخیره نمی‌شود (فقط hash).
- [ ] ایندکس ANN برای Plan، CatalogItem، User، و recommendation_candidate وجود دارد.
- [ ] `citext` extension ساخته می‌شود.
- [ ] migration expand/contract قابل اجراست.
