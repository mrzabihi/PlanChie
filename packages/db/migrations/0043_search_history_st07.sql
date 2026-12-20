-- ST07 — search history and personalization controls.
--
-- A shared device must never leak one account's search history or taste
-- preferences into the next account. Search history is therefore stored
-- server-side, owner-scoped (FK → user, cascade on delete), and can be
-- hard-deleted by the owner. Personalization consent reuses the existing
-- `user.taste_consent` column (default false — privacy first) and the
-- account-scoped `user_preference.worlds` array.
--
-- Idempotent: safe to re-run.

CREATE TABLE IF NOT EXISTS "user_search_history" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "query" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint

ALTER TABLE "user_search_history"
  DROP CONSTRAINT IF EXISTS "user_search_history_user_id_user_id_fk";
ALTER TABLE "user_search_history"
  ADD CONSTRAINT "user_search_history_user_id_user_id_fk"
  FOREIGN KEY ("user_id") REFERENCES "public"."user"("id")
  ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "user_search_history_user_created_idx"
  ON "user_search_history" ("user_id", "created_at");
