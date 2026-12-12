-- 0020_content — content administration: category / banner / featured plan.
-- The curated "surface content" the admin shapes the home + discover with.
-- Idempotent so re-running is safe.

-- 1. content_category (دسته)
CREATE TABLE IF NOT EXISTS "content_category" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "slug" text NOT NULL,
  "title" text NOT NULL,
  "blurb" text,
  "world" text,
  "kind" text NOT NULL DEFAULT 'rail',
  "is_active" boolean NOT NULL DEFAULT true,
  "order_index" integer NOT NULL DEFAULT 0,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS content_category_slug_uidx ON "content_category" ("slug");
CREATE INDEX IF NOT EXISTS content_category_active_idx ON "content_category" ("is_active", "order_index");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'content_category_kind_chk' AND conrelid = '"content_category"'::regclass) THEN
    ALTER TABLE "content_category" ADD CONSTRAINT content_category_kind_chk CHECK ("kind" IN ('world','rail'));
  END IF;
END $$;

-- 2. content_banner (بنر)
CREATE TABLE IF NOT EXISTS "content_banner" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "slot_key" text NOT NULL,
  "title" text NOT NULL,
  "lead" text NOT NULL,
  "cta" text NOT NULL,
  "href" text NOT NULL,
  "desktop" text NOT NULL,
  "mobile" text NOT NULL,
  "alt" text NOT NULL,
  "is_active" boolean NOT NULL DEFAULT true,
  "order_index" integer NOT NULL DEFAULT 0,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS content_banner_slot_uidx ON "content_banner" ("slot_key");
CREATE INDEX IF NOT EXISTS content_banner_active_idx ON "content_banner" ("is_active", "order_index");

-- 3. content_featured_plan (پلن ویژه)
CREATE TABLE IF NOT EXISTS "content_featured_plan" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "plan_id" uuid NOT NULL REFERENCES "plan"("id") ON DELETE CASCADE,
  "reason" text,
  "is_active" boolean NOT NULL DEFAULT true,
  "order_index" integer NOT NULL DEFAULT 0,
  "created_by" uuid NOT NULL REFERENCES "user"("id"),
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS content_featured_plan_uidx ON "content_featured_plan" ("plan_id");
CREATE INDEX IF NOT EXISTS content_featured_active_idx ON "content_featured_plan" ("is_active", "order_index");
