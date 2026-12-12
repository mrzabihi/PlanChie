-- 0005: magazine vertical slice — content, versions, editorial workflow,
-- showcase placement, league, and reader→plan-creator conversion events.
-- Idempotent: safe to re-run. Follows the journal convention (0004).
-- Spec: D:\PlanChie\PlanChie-Magazine-CLI.md §6–§9, §13–§14.

-- ═══════════════════════════════════════════════════════════════════════
-- magazine_article: the content item (editorial article, guide, story, video).
-- Content type / origin / media format / publish state are INDEPENDENT axes.
-- Stable id + mutable slug (old slugs preserved in magazine_slug_history).
-- ═══════════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS magazine_article (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id UUID NOT NULL REFERENCES "user"(id),
  slug TEXT NOT NULL,
  -- content type axis
  content_type TEXT NOT NULL DEFAULT 'article',
  -- origin axis: editorial vs member story vs sponsored
  origin TEXT NOT NULL DEFAULT 'editorial',
  -- media format axis
  media_format TEXT NOT NULL DEFAULT 'text',
  -- workflow state: draft → submitted → needs_revision|approved → scheduled|published → archived|stopped
  status TEXT NOT NULL DEFAULT 'draft',
  -- reading audience level
  audience TEXT NOT NULL DEFAULT 'public',
  -- sponsored labeling (never buys editorial rank — non-negotiable #12)
  is_sponsored BOOLEAN NOT NULL DEFAULT FALSE,
  sponsor_name TEXT,
  -- editorial metadata
  title TEXT NOT NULL,
  lead TEXT,
  cover_media_id UUID,
  cover_credit TEXT,
  world TEXT,               -- one of the 7 Worlds when the content maps to one
  city TEXT,
  topic TEXT,
  reading_minutes INTEGER,
  -- current published version (what readers see); set on publish
  current_version_id UUID,
  -- plan-conversion hook: the experience block this article offers
  plan_idea_title TEXT,
  plan_idea_world TEXT,
  plan_idea_description TEXT,
  published_at TIMESTAMPTZ,
  scheduled_for TIMESTAMPTZ,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'magazine_article_content_type_chk') THEN
    ALTER TABLE magazine_article ADD CONSTRAINT magazine_article_content_type_chk
      CHECK (content_type IN ('article','guide','interview','tutorial','story','group_report','video_short','video_long','dossier','league_notice','advertorial'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'magazine_article_origin_chk') THEN
    ALTER TABLE magazine_article ADD CONSTRAINT magazine_article_origin_chk
      CHECK (origin IN ('editorial','member','editor_pick','sponsored'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'magazine_article_media_format_chk') THEN
    ALTER TABLE magazine_article ADD CONSTRAINT magazine_article_media_format_chk
      CHECK (media_format IN ('text','video','gallery','mixed'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'magazine_article_status_chk') THEN
    ALTER TABLE magazine_article ADD CONSTRAINT magazine_article_status_chk
      CHECK (status IN ('draft','submitted','needs_revision','approved','scheduled','published','archived','stopped'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'magazine_article_audience_chk') THEN
    ALTER TABLE magazine_article ADD CONSTRAINT magazine_article_audience_chk
      CHECK (audience IN ('public','members','friends','plan_members','group_members'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'magazine_article_sponsored_label_chk') THEN
    ALTER TABLE magazine_article ADD CONSTRAINT magazine_article_sponsored_label_chk
      CHECK (NOT (is_sponsored = TRUE AND origin NOT IN ('sponsored')));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS magazine_article_slug_uidx ON magazine_article (slug) WHERE status <> 'archived';
CREATE INDEX IF NOT EXISTS magazine_article_status_idx ON magazine_article (status);
CREATE INDEX IF NOT EXISTS magazine_article_author_idx ON magazine_article (author_id);
CREATE INDEX IF NOT EXISTS magazine_article_published_idx ON magazine_article (published_at DESC) WHERE status = 'published';

-- ═══════════════════════════════════════════════════════════════════════
-- magazine_article_version: immutable content versions.
-- Editing APPROVED content creates a NEW version; the previous version stays
-- live until the next one is approved. Scheduling publishes the approved
-- version exactly once (idempotent — see magazine_publish_log).
-- ═══════════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS magazine_article_version (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id UUID NOT NULL REFERENCES magazine_article(id) ON DELETE CASCADE,
  version_no INTEGER NOT NULL,
  -- sanitized server-side HTML body (block editor output)
  body_html TEXT NOT NULL,
  -- revision metadata
  created_by UUID NOT NULL REFERENCES "user"(id),
  review_note TEXT,           -- visible to the author (rejection reason etc.)
  internal_note TEXT,         -- NEVER shown to the content owner
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (article_id, version_no)
);

CREATE INDEX IF NOT EXISTS magazine_article_version_article_idx ON magazine_article_version (article_id, version_no DESC);

-- ═══════════════════════════════════════════════════════════════════════
-- magazine_slug_history: old addresses redirect after a slug change.
-- ═══════════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS magazine_slug_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  old_slug TEXT NOT NULL,
  article_id UUID NOT NULL REFERENCES magazine_article(id) ON DELETE CASCADE,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (old_slug)
);

-- ═══════════════════════════════════════════════════════════════════════
-- magazine_publish_log: idempotency guard — a scheduled version publishes
-- exactly once. Two concurrent publishes create exactly one row.
-- ═══════════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS magazine_publish_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id UUID NOT NULL REFERENCES magazine_article(id) ON DELETE CASCADE,
  version_id UUID NOT NULL REFERENCES magazine_article_version(id),
  published_by UUID NOT NULL REFERENCES "user"(id),
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (article_id, version_id)
);

-- ═══════════════════════════════════════════════════════════════════════
-- magazine_showcase_slot: the front-page placement (ویترین).
-- Manual or automatic source, capacity, priority, mobile variant, repeat
-- limit, start/end, fallback, preview — per spec §5.
-- ═══════════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS magazine_showcase_slot (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slot_key TEXT NOT NULL,          -- 'hero', 'companion_1'..'companion_4', 'editor_pick', ...
  article_id UUID NOT NULL REFERENCES magazine_article(id) ON DELETE CASCADE,
  source TEXT NOT NULL DEFAULT 'manual',   -- manual | auto
  priority INTEGER NOT NULL DEFAULT 0,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by UUID NOT NULL REFERENCES "user"(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (slot_key)
);

-- ═══════════════════════════════════════════════════════════════════════
-- magazine_league: operational entity, separate from content.
-- Seasons, missions, judging, versioned scoring rules (spec §9).
-- ═══════════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS magazine_league (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  cover_media_id UUID,
  -- season lifecycle: draft → registration → active → submission_closed → judging → appeal_window → finalized → archived
  stage TEXT NOT NULL DEFAULT 'draft',
  rules_version INTEGER NOT NULL DEFAULT 1,
  -- versioned scoring rules (JSONB, typed+validated in the use-case layer)
  rules JSONB NOT NULL DEFAULT '{}'::jsonb,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  timezone TEXT NOT NULL DEFAULT 'Asia/Tehran',
  created_by UUID NOT NULL REFERENCES "user"(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (slug)
);

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'magazine_league_stage_chk') THEN
    ALTER TABLE magazine_league ADD CONSTRAINT magazine_league_stage_chk
      CHECK (stage IN ('draft','registration','active','submission_closed','judging','appeal_window','finalized','archived'));
  END IF;
END $$;

-- ═══════════════════════════════════════════════════════════════════════
-- magazine_conversion_event: reader→plan-creator attribution.
-- Recorded at draft creation (source of truth = the moment the draft is
-- created from the article). Deduplicated per (article_id, user_id).
-- ═══════════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS magazine_conversion_event (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id UUID NOT NULL REFERENCES magazine_article(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES "user"(id),
  -- 'draft_created' | 'plan_published' — the funnel steps we can attribute
  event TEXT NOT NULL,
  plan_id UUID,                -- the resulting plan (nullable until publish)
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (article_id, user_id, event)
);

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'magazine_conversion_event_chk') THEN
    ALTER TABLE magazine_conversion_event ADD CONSTRAINT magazine_conversion_event_chk
      CHECK (event IN ('draft_created','plan_published'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS magazine_conversion_article_idx ON magazine_conversion_event (article_id, event);
