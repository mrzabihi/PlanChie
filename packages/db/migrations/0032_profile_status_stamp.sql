-- Profile status stamp — the blue-ink «آماده به کار» stamp awarded once the
-- owner's profile reaches 100% completion (even with zero experiences).
-- (user_id, stamp_type) PK makes it idempotent: re-reaching 100% never
-- duplicates the stamp. first_completed_at records the one-time moment.
CREATE TABLE IF NOT EXISTS "profile_status_stamp" (
  "user_id" uuid NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "stamp_type" text NOT NULL,
  "first_completed_at" timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY ("user_id", "stamp_type")
);

CREATE INDEX IF NOT EXISTS "profile_status_stamp_user_idx" ON "profile_status_stamp" ("user_id");
