-- 0025: Notification system (task #26).
-- One `notification` row per recipient per event, deduped per user by
-- `dedupe_key` so a retried scheduler tick can never double-notify.
-- `notification_delivery` records one row per channel attempt so a failed push
-- never loses the in-app copy and retries are idempotent per (notification,
-- channel). `payload` is non-secret render data only. Idempotent.

CREATE TABLE IF NOT EXISTS "notification" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" uuid NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "kind" text NOT NULL,
  "title" text NOT NULL,
  "body" text NOT NULL,
  "href" text,
  "payload" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "dedupe_key" text NOT NULL,
  "read_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT notification_kind_chk CHECK ("kind" IN (
    'plan_invite','plan_reminder','plan_started','plan_ended','plan_cancelled',
    'membership_approved','membership_rejected','ticket_issued','group_broadcast',
    'review_result','system'
  ))
);
CREATE UNIQUE INDEX IF NOT EXISTS "notification_user_dedupe_uq"
  ON "notification" ("user_id", "dedupe_key");
CREATE INDEX IF NOT EXISTS "notification_user_created_idx"
  ON "notification" ("user_id", "created_at");
CREATE INDEX IF NOT EXISTS "notification_user_unread_idx"
  ON "notification" ("user_id", "read_at");

CREATE TABLE IF NOT EXISTS "notification_delivery" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "notification_id" uuid NOT NULL REFERENCES "notification"("id") ON DELETE CASCADE,
  "channel" text NOT NULL,
  "status" text NOT NULL DEFAULT 'pending',
  "attempts" text NOT NULL DEFAULT '0',
  "last_error" text,
  "sent_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT notification_delivery_channel_chk CHECK ("channel" IN ('in_app','push','email','sms')),
  CONSTRAINT notification_delivery_status_chk CHECK ("status" IN ('pending','sent','failed','skipped'))
);
CREATE UNIQUE INDEX IF NOT EXISTS "notification_delivery_uq"
  ON "notification_delivery" ("notification_id", "channel");
CREATE INDEX IF NOT EXISTS "notification_delivery_status_idx"
  ON "notification_delivery" ("status");

CREATE TABLE IF NOT EXISTS "notification_preference" (
  "user_id" uuid PRIMARY KEY REFERENCES "user"("id") ON DELETE CASCADE,
  "push_enabled" boolean NOT NULL DEFAULT true,
  "email_enabled" boolean NOT NULL DEFAULT false,
  "sms_enabled" boolean NOT NULL DEFAULT false,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
