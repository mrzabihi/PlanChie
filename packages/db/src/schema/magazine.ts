import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./identity";

/**
 * Magazine context — content, versions, editorial workflow, showcase, leagues,
 * and reader→plan-creator conversion events.
 *
 * Migration 0005. Spec: PlanChie-Magazine-CLI.md.
 * Key invariants (enforced in SQL + use-cases):
 *  - Editing approved content creates a NEW version; the old version stays
 *    live until the next is approved.
 *  - A scheduled version publishes exactly once (magazine_publish_log unique).
 *  - Conversion events dedupe per (article, user, event) — a duplicate
 *    request never changes the report.
 *  - Sponsored content is always labeled; it never buys editorial rank.
 */

export const MAGAZINE_CONTENT_TYPES = [
  "article",
  "guide",
  "interview",
  "tutorial",
  "story",
  "group_report",
  "video_short",
  "video_long",
  "dossier",
  "league_notice",
  "advertorial",
] as const;

export const MAGAZINE_ORIGINS = ["editorial", "member", "editor_pick", "sponsored"] as const;

export const MAGAZINE_MEDIA_FORMATS = ["text", "video", "gallery", "mixed"] as const;

export const MAGAZINE_STATUSES = [
  "draft",
  "submitted",
  "needs_revision",
  "approved",
  "scheduled",
  "published",
  "archived",
  "stopped",
] as const;

export const MAGAZINE_AUDIENCES = [
  "public",
  "members",
  "friends",
  "plan_members",
  "group_members",
] as const;

export const LEAGUE_STAGES = [
  "draft",
  "registration",
  "active",
  "submission_closed",
  "judging",
  "appeal_window",
  "finalized",
  "archived",
] as const;

export const CONVERSION_EVENTS = ["draft_created", "plan_published"] as const;

export const magazineArticle = pgTable(
  "magazine_article",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    authorId: uuid("author_id")
      .notNull()
      .references(() => user.id),
    slug: text("slug").notNull(),
    contentType: text("content_type").notNull().default("article"),
    origin: text("origin").notNull().default("editorial"),
    mediaFormat: text("media_format").notNull().default("text"),
    status: text("status").notNull().default("draft"),
    audience: text("audience").notNull().default("public"),
    isSponsored: boolean("is_sponsored").notNull().default(false),
    sponsorName: text("sponsor_name"),
    title: text("title").notNull(),
    lead: text("lead"),
    coverMediaId: uuid("cover_media_id"),
    coverCredit: text("cover_credit"),
    world: text("world"),
    city: text("city"),
    topic: text("topic"),
    readingMinutes: integer("reading_minutes"),
    currentVersionId: uuid("current_version_id"),
    planIdeaTitle: text("plan_idea_title"),
    planIdeaWorld: text("plan_idea_world"),
    planIdeaDescription: text("plan_idea_description"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    scheduledFor: timestamp("scheduled_for", { withTimezone: true }),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().default(sql`now()`),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().default(sql`now()`),
  },
  (t) => [
    uniqueIndex("magazine_article_slug_uidx").on(t.slug).where(sql`status <> 'archived'`),
    index("magazine_article_status_idx").on(t.status),
    index("magazine_article_author_idx").on(t.authorId),
    index("magazine_article_published_idx").on(t.publishedAt.desc()).where(sql`status = 'published'`),
  ],
);

export const magazineArticleVersion = pgTable(
  "magazine_article_version",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    articleId: uuid("article_id")
      .notNull()
      .references(() => magazineArticle.id, { onDelete: "cascade" }),
    versionNo: integer("version_no").notNull(),
    bodyHtml: text("body_html").notNull(),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => user.id),
    reviewNote: text("review_note"),
    internalNote: text("internal_note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().default(sql`now()`),
  },
  (t) => [
    uniqueIndex("magazine_article_version_no_uidx").on(t.articleId, t.versionNo),
    index("magazine_article_version_article_idx").on(t.articleId, t.versionNo.desc()),
  ],
);

export const magazineSlugHistory = pgTable(
  "magazine_slug_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    oldSlug: text("old_slug").notNull(),
    articleId: uuid("article_id")
      .notNull()
      .references(() => magazineArticle.id, { onDelete: "cascade" }),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().default(sql`now()`),
  },
  (t) => [uniqueIndex("magazine_slug_history_uidx").on(t.oldSlug)],
);

export const magazinePublishLog = pgTable(
  "magazine_publish_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    articleId: uuid("article_id")
      .notNull()
      .references(() => magazineArticle.id, { onDelete: "cascade" }),
    versionId: uuid("version_id").notNull(),
    publishedBy: uuid("published_by")
      .notNull()
      .references(() => user.id),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull().default(sql`now()`),
  },
  (t) => [uniqueIndex("magazine_publish_log_uidx").on(t.articleId, t.versionId)],
);

export const magazineShowcaseSlot = pgTable(
  "magazine_showcase_slot",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slotKey: text("slot_key").notNull(),
    articleId: uuid("article_id")
      .notNull()
      .references(() => magazineArticle.id, { onDelete: "cascade" }),
    source: text("source").notNull().default("manual"),
    priority: integer("priority").notNull().default(0),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    isActive: boolean("is_active").notNull().default(true),
    updatedBy: uuid("updated_by")
      .notNull()
      .references(() => user.id),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().default(sql`now()`),
  },
  (t) => [uniqueIndex("magazine_showcase_slot_uidx").on(t.slotKey)],
);

export const magazineLeague = pgTable(
  "magazine_league",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    coverMediaId: uuid("cover_media_id"),
    stage: text("stage").notNull().default("draft"),
    rulesVersion: integer("rules_version").notNull().default(1),
    rules: jsonb("rules").notNull().default(sql`'{}'::jsonb`),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    timezone: text("timezone").notNull().default("Asia/Tehran"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().default(sql`now()`),
  },
  (t) => [uniqueIndex("magazine_league_slug_uidx").on(t.slug)],
);

export const magazineConversionEvent = pgTable(
  "magazine_conversion_event",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    articleId: uuid("article_id")
      .notNull()
      .references(() => magazineArticle.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id),
    event: text("event").notNull(),
    planId: uuid("plan_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().default(sql`now()`),
  },
  (t) => [
    uniqueIndex("magazine_conversion_uidx").on(t.articleId, t.userId, t.event),
    index("magazine_conversion_article_idx").on(t.articleId, t.event),
  ],
);
