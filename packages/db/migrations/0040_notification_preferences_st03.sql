-- 0040: Notification preferences (ST03) — category toggles, quiet hours, and
-- the `marketing` notification kind.
--
-- `notification_preference` gains three independent category toggles (invite,
-- schedule change, marketing) and a quiet-hours window in Asia/Tehran local
-- time. Defaults preserve the previous behaviour: invites and schedule changes
-- on, marketing off, quiet hours off (22:00–08:00 when enabled).
--
-- `notification_kind_chk` is widened to allow the new `marketing` kind.
-- Idempotent: safe to re-run.

ALTER TABLE "notification_preference"
  ADD COLUMN IF NOT EXISTS "invite_enabled" boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "schedule_change_enabled" boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "marketing_enabled" boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "quiet_hours_enabled" boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "quiet_hours_start" text NOT NULL DEFAULT '22:00',
  ADD COLUMN IF NOT EXISTS "quiet_hours_end" text NOT NULL DEFAULT '08:00';

ALTER TABLE "notification_preference"
  DROP CONSTRAINT IF EXISTS "notification_preference_quiet_start_chk";
ALTER TABLE "notification_preference"
  ADD CONSTRAINT "notification_preference_quiet_start_chk"
  CHECK ("quiet_hours_start" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');

ALTER TABLE "notification_preference"
  DROP CONSTRAINT IF EXISTS "notification_preference_quiet_end_chk";
ALTER TABLE "notification_preference"
  ADD CONSTRAINT "notification_preference_quiet_end_chk"
  CHECK ("quiet_hours_end" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');

ALTER TABLE "notification"
  DROP CONSTRAINT IF EXISTS "notification_kind_chk";
ALTER TABLE "notification"
  ADD CONSTRAINT "notification_kind_chk" CHECK ("kind" IN (
    'plan_invite','plan_reminder','plan_started','plan_ended','plan_cancelled',
    'membership_approved','membership_rejected','ticket_issued','group_broadcast',
    'review_result','marketing','system'
  ));
