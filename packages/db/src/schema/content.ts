import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { inList } from "./_shared";
import { user } from "./identity";
import { plan } from "./plan";

/**
 * Content administration context — the curated "surface content" the admin
 * shapes the home + discover with: categories (دسته), banners (بنر) and
 * featured plans (پلن ویژه). Articles and videos live in the magazine slice.
 *
 * Migration 0020. Invariants:
 *   - a category slug is globally unique (canonicalized at the usecase layer).
 *   - a banner slotKey is globally unique.
 *   - a plan is featured at most once (unique plan_id).
 * Every write is admin-only (`content.manage`); reads (active items) are public.
 */

export const CONTENT_CATEGORY_KINDS = ["world", "rail"] as const;

export const contentCategory = pgTable(
  "content_category",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    blurb: text("blurb"),
    /** One of the 7 fixed Worlds (null = standalone rail category). */
    world: text("world"),
    kind: text("kind").notNull().default("rail"),
    isActive: boolean("is_active").notNull().default(true),
    orderIndex: integer("order_index").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("content_category_slug_uidx").on(t.slug),
    check("content_category_kind_chk", sql`${t.kind} IN (${sql.raw(inList(CONTENT_CATEGORY_KINDS))})`),
    index("content_category_active_idx").on(t.isActive, t.orderIndex),
  ],
);

export const contentBanner = pgTable(
  "content_banner",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slotKey: text("slot_key").notNull(),
    title: text("title").notNull(),
    lead: text("lead").notNull(),
    cta: text("cta").notNull(),
    href: text("href").notNull(),
    desktop: text("desktop").notNull(),
    mobile: text("mobile").notNull(),
    alt: text("alt").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    orderIndex: integer("order_index").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("content_banner_slot_uidx").on(t.slotKey),
    index("content_banner_active_idx").on(t.isActive, t.orderIndex),
  ],
);

export const contentFeaturedPlan = pgTable(
  "content_featured_plan",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id").notNull().references(() => plan.id, { onDelete: "cascade" }),
    reason: text("reason"),
    isActive: boolean("is_active").notNull().default(true),
    orderIndex: integer("order_index").notNull().default(0),
    createdBy: uuid("created_by").notNull().references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("content_featured_plan_uidx").on(t.planId),
    index("content_featured_active_idx").on(t.isActive, t.orderIndex),
  ],
);
