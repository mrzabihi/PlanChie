-- PS07 — «یک یادگاری را امن به اشتراک بگذارم».
--
-- A share link is an un-guessable token whose SHA-256 is the only thing stored
-- (token_hash). The card is a REDACTED snapshot built from an explicit
-- allowlist — never invite data, birth date, QR, exact address, phone, email,
-- or national id. Revoking sets revoked_at; a revoked link is rejected.
--
-- Revert: DROP TABLE IF EXISTS "passport_share";
-- Duplicate check: SELECT token_hash, count(*) FROM passport_share GROUP BY 1 HAVING count(*) > 1;

CREATE TABLE IF NOT EXISTS "passport_share" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "plan_id" uuid NOT NULL,
  "token_hash" text NOT NULL,
  "allowlist" jsonb NOT NULL,
  "card" jsonb NOT NULL,
  "revoked_at" timestamp with time zone,
  "expires_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint

ALTER TABLE "passport_share"
  DROP CONSTRAINT IF EXISTS "passport_share_user_id_user_id_fk";
ALTER TABLE "passport_share"
  ADD CONSTRAINT "passport_share_user_id_user_id_fk"
  FOREIGN KEY ("user_id") REFERENCES "public"."user"("id")
  ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint

ALTER TABLE "passport_share"
  DROP CONSTRAINT IF EXISTS "passport_share_plan_id_plan_id_fk";
ALTER TABLE "passport_share"
  ADD CONSTRAINT "passport_share_plan_id_plan_id_fk"
  FOREIGN KEY ("plan_id") REFERENCES "public"."plan"("id")
  ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "passport_share_token_hash_uq"
  ON "passport_share" USING btree ("token_hash");
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "passport_share_user_idx"
  ON "passport_share" USING btree ("user_id");
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "passport_share_plan_idx"
  ON "passport_share" USING btree ("plan_id");
