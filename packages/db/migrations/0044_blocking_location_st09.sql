-- ST09 — block list and precise-location consent.
--
-- `blocked_user` is an owner-scoped block list: one row per (blocker, blocked)
-- pair, both FKs cascade with the account, a self-block is rejected by a check
-- constraint, and the pair is unique so blocking is idempotent. Un-blocking is
-- a hard DELETE and never restores membership or friendship.
--
-- `user.precise_location_consent` is an explicit opt-in for precise location,
-- default false: the product never turns GPS on automatically and the city is
-- changed manually.
--
-- Idempotent: safe to re-run.

CREATE TABLE IF NOT EXISTS "blocked_user" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "blocker_id" uuid NOT NULL,
  "blocked_id" uuid NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint

ALTER TABLE "blocked_user"
  DROP CONSTRAINT IF EXISTS "blocked_user_blocker_id_user_id_fk";
ALTER TABLE "blocked_user"
  ADD CONSTRAINT "blocked_user_blocker_id_user_id_fk"
  FOREIGN KEY ("blocker_id") REFERENCES "public"."user"("id")
  ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint

ALTER TABLE "blocked_user"
  DROP CONSTRAINT IF EXISTS "blocked_user_blocked_id_user_id_fk";
ALTER TABLE "blocked_user"
  ADD CONSTRAINT "blocked_user_blocked_id_user_id_fk"
  FOREIGN KEY ("blocked_id") REFERENCES "public"."user"("id")
  ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint

ALTER TABLE "blocked_user"
  DROP CONSTRAINT IF EXISTS "blocked_user_pair_not_self_chk";
ALTER TABLE "blocked_user"
  ADD CONSTRAINT "blocked_user_pair_not_self_chk"
  CHECK ("blocker_id" <> "blocked_id");
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "blocked_user_pair_uq"
  ON "blocked_user" ("blocker_id", "blocked_id");
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "blocked_user_blocker_idx"
  ON "blocked_user" ("blocker_id");
--> statement-breakpoint

ALTER TABLE "user"
  ADD COLUMN IF NOT EXISTS "precise_location_consent" boolean DEFAULT false NOT NULL;
