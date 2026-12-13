-- 0027: Profile location — bilingual province + country (task #51).
--
-- Additive only. The identity profile already stored city in both scripts
-- (`city_fa` / `city_en`); this adds the matching province and country pairs so
-- a member can record their full location in Persian and English. All nullable,
-- no backfill required. Idempotent.

ALTER TABLE "user_profile"
  ADD COLUMN IF NOT EXISTS "province_fa" text;

ALTER TABLE "user_profile"
  ADD COLUMN IF NOT EXISTS "province_en" text;

ALTER TABLE "user_profile"
  ADD COLUMN IF NOT EXISTS "country_fa" text;

ALTER TABLE "user_profile"
  ADD COLUMN IF NOT EXISTS "country_en" text;
