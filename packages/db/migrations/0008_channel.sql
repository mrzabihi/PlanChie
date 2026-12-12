-- 0008 — channel architecture (CIMO phase 1): user.handle + channel + channel_member.
-- A channel is a permanent collection / organizer; many plans hang off one channel.
-- Idempotent so re-running is safe.

-- 1. @handle — unique, normalized, optional (only for channel/public identity).
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "handle" text;

CREATE UNIQUE INDEX IF NOT EXISTS user_handle_uq
  ON "user" ("handle")
  WHERE "handle" IS NOT NULL;

-- 2. channel
CREATE TABLE IF NOT EXISTS "channel" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "owner_id" uuid NOT NULL REFERENCES "user"("id") ON DELETE RESTRICT,
  "handle" text NOT NULL,
  "name" text NOT NULL,
  "description" text,
  "visibility" text NOT NULL DEFAULT 'public',
  "join_policy" text NOT NULL DEFAULT 'open',
  "status" text NOT NULL DEFAULT 'active',
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  "deleted_at" timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS channel_handle_uq ON "channel" ("handle");
CREATE INDEX IF NOT EXISTS channel_owner_idx ON "channel" ("owner_id");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'channel_visibility_chk' AND conrelid = '"channel"'::regclass) THEN
    ALTER TABLE "channel" ADD CONSTRAINT channel_visibility_chk CHECK ("visibility" IN ('public','private','secret'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'channel_join_chk' AND conrelid = '"channel"'::regclass) THEN
    ALTER TABLE "channel" ADD CONSTRAINT channel_join_chk CHECK ("join_policy" IN ('open','approval','invite_only'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'channel_status_chk' AND conrelid = '"channel"'::regclass) THEN
    ALTER TABLE "channel" ADD CONSTRAINT channel_status_chk CHECK ("status" IN ('active','paused','closed'));
  END IF;
END $$;

-- 3. channel_member
CREATE TABLE IF NOT EXISTS "channel_member" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "channel_id" uuid NOT NULL REFERENCES "channel"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "user"("id"),
  "role" text NOT NULL DEFAULT 'member',
  "status" text NOT NULL DEFAULT 'active',
  "joined_at" timestamptz NOT NULL DEFAULT now(),
  "left_at" timestamptz
);

-- one active/invited membership per (channel, user)
CREATE UNIQUE INDEX IF NOT EXISTS channel_member_one_active
  ON "channel_member" ("channel_id", "user_id")
  WHERE "status" IN ('active','invited');

CREATE INDEX IF NOT EXISTS channel_member_user_idx ON "channel_member" ("user_id");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'channel_member_role_chk' AND conrelid = '"channel_member"'::regclass) THEN
    ALTER TABLE "channel_member" ADD CONSTRAINT channel_member_role_chk CHECK ("role" IN ('owner','admin','member'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'channel_member_status_chk' AND conrelid = '"channel_member"'::regclass) THEN
    ALTER TABLE "channel_member" ADD CONSTRAINT channel_member_status_chk CHECK ("status" IN ('active','invited','banned','left'));
  END IF;
END $$;
