-- SE06 — reversible upgrade: de-duplicate live occurrences and normalise legacy
-- profile avatar values without deleting valid data.
--
-- Additive + idempotent: safe to re-run. Re-running finds no live duplicates
-- (they were soft-deleted) and no non-conforming avatar values (they were moved
-- to `legacy_avatar_url`).
--
-- Revert (run in this order):
--   DROP INDEX IF EXISTS "occurrence_plan_starts_live_uq";
--   UPDATE "occurrence" SET "deleted_at" = NULL, "updated_at" = now()
--     WHERE "id" IN (SELECT "duplicate_id" FROM "occurrence_dedupe_log");
--   DROP TABLE IF EXISTS "occurrence_dedupe_log";
--   ALTER TABLE "user_profile" DROP CONSTRAINT IF EXISTS "user_profile_avatar_url_chk";
--   UPDATE "user_profile" SET "avatar_url" = "legacy_avatar_url"
--     WHERE "legacy_avatar_url" IS NOT NULL;
--   ALTER TABLE "user_profile" DROP COLUMN IF EXISTS "legacy_avatar_url";
--
-- Conflict report (run BEFORE applying; rows are merged, never deleted):
--   -- duplicate live occurrences (same plan + start):
--   SELECT plan_id, starts_at, count(*) FROM occurrence
--   WHERE deleted_at IS NULL AND starts_at IS NOT NULL
--   GROUP BY 1,2 HAVING count(*) > 1;
--   -- legacy profile avatar values that are not internal paths:
--   SELECT user_id, avatar_url FROM user_profile
--   WHERE avatar_url IS NOT NULL
--     AND avatar_url NOT LIKE '/%'
--     AND avatar_url !~ '^initials:[0-9a-fA-F]{3,8}$';

CREATE TABLE IF NOT EXISTS "occurrence_dedupe_log" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "duplicate_id" uuid NOT NULL,
  "canonical_id" uuid NOT NULL,
  "seats_before" integer NOT NULL DEFAULT 0,
  "seats_after" integer NOT NULL DEFAULT 0,
  "merged_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "occurrence_dedupe_log_duplicate_uq"
  ON "occurrence_dedupe_log" ("duplicate_id");
--> statement-breakpoint

DO $$
BEGIN
  CREATE TEMP TABLE IF NOT EXISTS _se06_dup (dup_id uuid PRIMARY KEY, keep_id uuid NOT NULL);
  TRUNCATE _se06_dup;
  INSERT INTO _se06_dup (dup_id, keep_id)
  SELECT id, keep_id FROM (
    SELECT id,
           first_value(id) OVER (PARTITION BY plan_id, starts_at ORDER BY created_at ASC, id ASC) AS keep_id,
           row_number() OVER (PARTITION BY plan_id, starts_at ORDER BY created_at ASC, id ASC) AS rn
    FROM occurrence
    WHERE deleted_at IS NULL AND starts_at IS NOT NULL
  ) ranked
  WHERE rn > 1;

  -- Merge seats into the canonical row (never lower it; never exceed capacity).
  UPDATE occurrence o
  SET seats_taken = g.max_seats,
      capacity = CASE WHEN o.capacity IS NULL THEN NULL ELSE GREATEST(o.capacity, g.max_seats) END,
      updated_at = now()
  FROM (
    SELECT d.keep_id, max(o2.seats_taken) AS max_seats
    FROM _se06_dup d
    JOIN occurrence o2 ON o2.id = d.dup_id OR o2.id = d.keep_id
    GROUP BY d.keep_id
  ) g
  WHERE o.id = g.keep_id
    AND (o.seats_taken < g.max_seats OR (o.capacity IS NOT NULL AND o.capacity < g.max_seats));

  -- Withdraw pending join requests that would collide with a pending request
  -- already on the canonical occurrence (keeps the unique pending index valid).
  UPDATE plan_join_request r
  SET status = 'withdrawn', resolved_at = now()
  FROM _se06_dup d
  WHERE r.occurrence_id = d.dup_id
    AND r.status = 'pending'
    AND EXISTS (
      SELECT 1 FROM plan_join_request k
      WHERE k.occurrence_id = d.keep_id AND k.user_id = r.user_id AND k.status = 'pending'
    );

  -- Withdraw active experience claims on a duplicate that would collide with an
  -- active claim the same user already holds on the canonical occurrence
  -- (keeps experience_claim_occurrence_uq valid after the repoint).
  UPDATE experience_claim c
  SET status = 'revoked', revoked_at = now(), updated_at = now()
  FROM _se06_dup d
  WHERE c.occurrence_id = d.dup_id::text
    AND c.status <> 'revoked'
    AND EXISTS (
      SELECT 1 FROM experience_claim k
      WHERE k.occurrence_id = d.keep_id::text
        AND k.user_id = c.user_id
        AND k.status <> 'revoked'
    );

  -- Repoint every child row to the canonical occurrence.
  UPDATE plan_join_request r SET occurrence_id = d.keep_id FROM _se06_dup d WHERE r.occurrence_id = d.dup_id;
  UPDATE ticket t SET occurrence_id = d.keep_id FROM _se06_dup d WHERE t.occurrence_id = d.dup_id;
  UPDATE check_in c SET occurrence_id = d.keep_id FROM _se06_dup d WHERE c.occurrence_id = d.dup_id;
  UPDATE "order" o SET occurrence_id = d.keep_id FROM _se06_dup d WHERE o.occurrence_id = d.dup_id;
  UPDATE experience_rating e SET occurrence_id = d.keep_id FROM _se06_dup d WHERE e.occurrence_id = d.dup_id;
  UPDATE organizer_rating e SET occurrence_id = d.keep_id FROM _se06_dup d WHERE e.occurrence_id = d.dup_id;
  UPDATE experience_claim c SET occurrence_id = d.keep_id::text FROM _se06_dup d WHERE c.occurrence_id = d.dup_id::text;

  -- Record the merge, then soft-delete the duplicate (never hard-delete).
  INSERT INTO occurrence_dedupe_log (duplicate_id, canonical_id, seats_before, seats_after)
  SELECT d.dup_id, d.keep_id, o.seats_taken, k.seats_taken
  FROM _se06_dup d
  JOIN occurrence o ON o.id = d.dup_id
  JOIN occurrence k ON k.id = d.keep_id
  ON CONFLICT (duplicate_id) DO NOTHING;

  UPDATE occurrence o SET deleted_at = now(), updated_at = now()
  FROM _se06_dup d WHERE o.id = d.dup_id;

  DROP TABLE IF EXISTS _se06_dup;
END $$;
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "occurrence_plan_starts_live_uq"
  ON "occurrence" ("plan_id", "starts_at")
  WHERE "deleted_at" IS NULL AND "starts_at" IS NOT NULL;
--> statement-breakpoint

ALTER TABLE "user_profile" ADD COLUMN IF NOT EXISTS "legacy_avatar_url" text;
--> statement-breakpoint

UPDATE "user_profile"
SET "legacy_avatar_url" = "avatar_url", "avatar_url" = NULL
WHERE "avatar_url" IS NOT NULL
  AND "avatar_url" NOT LIKE '/%'
  AND "avatar_url" !~ '^initials:[0-9a-fA-F]{3,8}$';
--> statement-breakpoint

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'user_profile_avatar_url_chk' AND conrelid = '"user_profile"'::regclass
  ) THEN
    ALTER TABLE "user_profile" ADD CONSTRAINT "user_profile_avatar_url_chk"
      CHECK ("avatar_url" IS NULL OR "avatar_url" LIKE '/%' OR "avatar_url" ~ '^initials:[0-9a-fA-F]{3,8}$');
  END IF;
END $$;
