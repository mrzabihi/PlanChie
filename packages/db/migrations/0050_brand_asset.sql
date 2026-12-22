-- Brand asset registry — indexes every file under `Visual Identity/` so the
-- database is the single source of truth for the project's brand assets.
--
-- Additive and idempotent: the sync script upserts by `path` and never
-- deletes rows for files that still exist.
--
-- Revert: DROP TABLE IF EXISTS "brand_asset";
-- Duplicate check (run BEFORE applying, must return 0 rows):
--   SELECT path, count(*) FROM brand_asset GROUP BY 1 HAVING count(*) > 1;

CREATE TABLE IF NOT EXISTS "brand_asset" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "path" text NOT NULL,
  "category" text NOT NULL,
  "pack" text,
  "filename" text NOT NULL,
  "ext" text NOT NULL,
  "mime" text NOT NULL,
  "byte_size" integer NOT NULL,
  "sha256" text NOT NULL,
  "width" integer,
  "height" integer,
  "is_public" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "brand_asset_path_uq"
  ON "brand_asset" USING btree ("path");
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "brand_asset_sha256_idx"
  ON "brand_asset" USING btree ("sha256");
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "brand_asset_category_idx"
  ON "brand_asset" USING btree ("category");
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "brand_asset_ext_idx"
  ON "brand_asset" USING btree ("ext");
--> statement-breakpoint

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'brand_asset_byte_size_chk'
  ) THEN
    ALTER TABLE "brand_asset"
      ADD CONSTRAINT "brand_asset_byte_size_chk" CHECK ("byte_size" >= 0);
  END IF;
END $$;
--> statement-breakpoint

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'brand_asset_sha256_chk'
  ) THEN
    ALTER TABLE "brand_asset"
      ADD CONSTRAINT "brand_asset_sha256_chk" CHECK ("sha256" ~ '^[0-9a-f]{64}$');
  END IF;
END $$;
