-- 0019_artwork — sticker art choice (J1–J4): explicit user artwork reference.
--
-- `art_choice` stores a *reference* only: one of
--   {kind:"auto"} | {kind:"sticker",id,version:"v1"} | {kind:"upload",key} | {kind:"none"}
-- NULL means "auto" (deterministic topic→world→neutral, resolved at render time).
-- The binary lives in the public asset store (/brand/stickers/v1/…), never here.
-- Surface mapping: plan = cover, channel = group emblem, invite = card art.

ALTER TABLE "plan"    ADD COLUMN IF NOT EXISTS "art_choice" jsonb;
ALTER TABLE "channel" ADD COLUMN IF NOT EXISTS "art_choice" jsonb;
ALTER TABLE "invite"  ADD COLUMN IF NOT EXISTS "art_choice" jsonb;
