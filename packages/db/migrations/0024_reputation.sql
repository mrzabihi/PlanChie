-- 0024: Reputation (redesign epic Phase 2) — three INDEPENDENT rating
-- identities: experience / organizer / group. Never merged into one score.
-- Eligibility is server-verified attendance only; rows start `pending` and a
-- curator moderates them. Idempotent.

CREATE TABLE IF NOT EXISTS "experience_rating" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "rater_id" uuid NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "plan_id" uuid NOT NULL REFERENCES "plan"("id") ON DELETE CASCADE,
  "occurrence_id" uuid REFERENCES "occurrence"("id") ON DELETE SET NULL,
  "scores" jsonb NOT NULL,
  "overall" integer NOT NULL,
  "comment" text,
  "status" text NOT NULL DEFAULT 'pending',
  "source" text NOT NULL DEFAULT 'verified_attendance',
  "checked_at" timestamptz NOT NULL DEFAULT now(),
  "confidence" numeric(3,2) NOT NULL DEFAULT 1.00,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT experience_rating_overall_chk CHECK ("overall" BETWEEN 1 AND 5),
  CONSTRAINT experience_rating_status_chk CHECK ("status" IN ('pending','approved','rejected','flagged')),
  CONSTRAINT experience_rating_source_chk CHECK ("source" IN ('verified_attendance','host_verified')),
  CONSTRAINT experience_rating_confidence_chk CHECK ("confidence" >= 0 AND "confidence" <= 1)
);
CREATE UNIQUE INDEX IF NOT EXISTS "experience_rating_rater_plan_uq"
  ON "experience_rating" ("rater_id", "plan_id");
CREATE INDEX IF NOT EXISTS "experience_rating_plan_idx" ON "experience_rating" ("plan_id");
CREATE INDEX IF NOT EXISTS "experience_rating_status_idx" ON "experience_rating" ("status");

CREATE TABLE IF NOT EXISTS "organizer_rating" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "rater_id" uuid NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "organizer_id" uuid NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "plan_id" uuid REFERENCES "plan"("id") ON DELETE SET NULL,
  "occurrence_id" uuid REFERENCES "occurrence"("id") ON DELETE SET NULL,
  "scores" jsonb NOT NULL,
  "overall" integer NOT NULL,
  "comment" text,
  "status" text NOT NULL DEFAULT 'pending',
  "source" text NOT NULL DEFAULT 'verified_attendance',
  "checked_at" timestamptz NOT NULL DEFAULT now(),
  "confidence" numeric(3,2) NOT NULL DEFAULT 1.00,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT organizer_rating_overall_chk CHECK ("overall" BETWEEN 1 AND 5),
  CONSTRAINT organizer_rating_status_chk CHECK ("status" IN ('pending','approved','rejected','flagged')),
  CONSTRAINT organizer_rating_source_chk CHECK ("source" IN ('verified_attendance','host_verified')),
  CONSTRAINT organizer_rating_confidence_chk CHECK ("confidence" >= 0 AND "confidence" <= 1),
  CONSTRAINT organizer_rating_self_chk CHECK ("rater_id" <> "organizer_id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "organizer_rating_rater_organizer_plan_uq"
  ON "organizer_rating" ("rater_id", "organizer_id", "plan_id");
CREATE INDEX IF NOT EXISTS "organizer_rating_organizer_idx" ON "organizer_rating" ("organizer_id");
CREATE INDEX IF NOT EXISTS "organizer_rating_status_idx" ON "organizer_rating" ("status");

CREATE TABLE IF NOT EXISTS "group_rating" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "rater_id" uuid NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "channel_id" uuid NOT NULL REFERENCES "channel"("id") ON DELETE CASCADE,
  "plan_id" uuid REFERENCES "plan"("id") ON DELETE SET NULL,
  "scores" jsonb NOT NULL,
  "overall" integer NOT NULL,
  "comment" text,
  "status" text NOT NULL DEFAULT 'pending',
  "source" text NOT NULL DEFAULT 'verified_attendance',
  "checked_at" timestamptz NOT NULL DEFAULT now(),
  "confidence" numeric(3,2) NOT NULL DEFAULT 1.00,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT group_rating_overall_chk CHECK ("overall" BETWEEN 1 AND 5),
  CONSTRAINT group_rating_status_chk CHECK ("status" IN ('pending','approved','rejected','flagged')),
  CONSTRAINT group_rating_source_chk CHECK ("source" IN ('verified_attendance','host_verified')),
  CONSTRAINT group_rating_confidence_chk CHECK ("confidence" >= 0 AND "confidence" <= 1)
);
CREATE UNIQUE INDEX IF NOT EXISTS "group_rating_rater_channel_plan_uq"
  ON "group_rating" ("rater_id", "channel_id", "plan_id");
CREATE INDEX IF NOT EXISTS "group_rating_channel_idx" ON "group_rating" ("channel_id");
CREATE INDEX IF NOT EXISTS "group_rating_status_idx" ON "group_rating" ("status");
