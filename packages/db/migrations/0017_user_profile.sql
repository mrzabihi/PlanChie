-- 0017_user_profile — identity profile (J4 + GINI M3b)
-- One private identity record per user. `national_id_enc` MUST be encrypted at
-- rest by the DB adapter (never plaintext). `birth_date` is date-only and only
-- rendered in the account owner's own private view.
CREATE TABLE IF NOT EXISTS "user_profile" (
  "user_id" uuid PRIMARY KEY NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "first_name_fa" text,
  "last_name_fa" text,
  "first_name_en" text,
  "last_name_en" text,
  "birth_date" date,
  "father_name_fa" text,
  "national_id_enc" text,
  "avatar_url" text,
  "city_fa" text,
  "city_en" text,
  "bio" text,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
