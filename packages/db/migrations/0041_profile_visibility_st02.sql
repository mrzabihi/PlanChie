-- ST02 — per-field profile visibility.
--
-- The account holder controls, field by field, whether a profile field is
-- `public` (visible to any signed-in viewer on search / collaborator cards)
-- or `private` (owner only). Defaults are privacy-first: the three fields the
-- collaborator picker already exposed (name, handle, avatar) stay public;
-- bio, city, birth date and activities default to private.
--
-- Idempotent: safe to re-run.

ALTER TABLE "user_profile"
  ADD COLUMN IF NOT EXISTS "name_visibility" text NOT NULL DEFAULT 'public',
  ADD COLUMN IF NOT EXISTS "handle_visibility" text NOT NULL DEFAULT 'public',
  ADD COLUMN IF NOT EXISTS "avatar_visibility" text NOT NULL DEFAULT 'public',
  ADD COLUMN IF NOT EXISTS "bio_visibility" text NOT NULL DEFAULT 'private',
  ADD COLUMN IF NOT EXISTS "city_visibility" text NOT NULL DEFAULT 'private',
  ADD COLUMN IF NOT EXISTS "birth_date_visibility" text NOT NULL DEFAULT 'private',
  ADD COLUMN IF NOT EXISTS "activities_visibility" text NOT NULL DEFAULT 'private';

ALTER TABLE "user_profile" DROP CONSTRAINT IF EXISTS "user_profile_name_visibility_chk";
ALTER TABLE "user_profile" ADD CONSTRAINT "user_profile_name_visibility_chk"
  CHECK ("name_visibility" IN ('public', 'private'));

ALTER TABLE "user_profile" DROP CONSTRAINT IF EXISTS "user_profile_handle_visibility_chk";
ALTER TABLE "user_profile" ADD CONSTRAINT "user_profile_handle_visibility_chk"
  CHECK ("handle_visibility" IN ('public', 'private'));

ALTER TABLE "user_profile" DROP CONSTRAINT IF EXISTS "user_profile_avatar_visibility_chk";
ALTER TABLE "user_profile" ADD CONSTRAINT "user_profile_avatar_visibility_chk"
  CHECK ("avatar_visibility" IN ('public', 'private'));

ALTER TABLE "user_profile" DROP CONSTRAINT IF EXISTS "user_profile_bio_visibility_chk";
ALTER TABLE "user_profile" ADD CONSTRAINT "user_profile_bio_visibility_chk"
  CHECK ("bio_visibility" IN ('public', 'private'));

ALTER TABLE "user_profile" DROP CONSTRAINT IF EXISTS "user_profile_city_visibility_chk";
ALTER TABLE "user_profile" ADD CONSTRAINT "user_profile_city_visibility_chk"
  CHECK ("city_visibility" IN ('public', 'private'));

ALTER TABLE "user_profile" DROP CONSTRAINT IF EXISTS "user_profile_birth_date_visibility_chk";
ALTER TABLE "user_profile" ADD CONSTRAINT "user_profile_birth_date_visibility_chk"
  CHECK ("birth_date_visibility" IN ('public', 'private'));

ALTER TABLE "user_profile" DROP CONSTRAINT IF EXISTS "user_profile_activities_visibility_chk";
ALTER TABLE "user_profile" ADD CONSTRAINT "user_profile_activities_visibility_chk"
  CHECK ("activities_visibility" IN ('public', 'private'));
