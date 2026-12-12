/**
 * Content administration use-cases — category / banner / featured plan.
 *
 * Writes are admin-only (the `content.manage` capability). Reads (active
 * items only) are public and power the home + discover surfaces. The dev
 * in-memory store is the local write path; production goes through the DB
 * (migration 0020). Default-deny on every write.
 *
 * Uniqueness is canonicalized and checked at the usecase layer (a slug is
 * normalized once and compared normalized) — mirroring the standing
 * canonicalization rule; the DB unique index is the last line of defense.
 */
import { z } from "zod";
import { Errors } from "@planchie/shared";
import {
  devContentStore,
  devId,
  isDevContentMode,
  type DevContentBanner,
  type DevContentCategory,
  type DevContentFeatured,
} from "./dev-store";
import type { ContentBannerView, ContentCategoryView, ContentFeaturedView, ContentSnapshot } from "./types";

// ── Permissions ─────────────────────────────────────────────────────────

export type ContentPermission = "content.manage";

export interface ContentActor {
  userId: string;
  permissions: ContentPermission[];
}

function can(actor: ContentActor, perm: ContentPermission): boolean {
  return actor.permissions.includes(perm);
}

// ── Canonicalization (one rule, every layer) ─────────────────────────────
// trim → lowercase → Arabic/Persian ی/ي و ک/ك → ی/ک → strip ZWNJ → collapse
// whitespace/underscore runs to a single hyphen. Stored value is the display
// slug; the normalized value is what uniqueness is compared on.

function canonicalSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/\u200c/g, "")
    .replace(/[\s_]+/g, "-");
}

// ── Input schemas ────────────────────────────────────────────────────────

const categoryInput = z.object({
  /** Present = update that category; absent = create. */
  id: z.string().min(1).optional(),
  slug: z.string().trim().min(2, "نامک حداقل ۲ حرف").max(60),
  title: z.string().trim().min(2, "عنوان حداقل ۲ حرف").max(80),
  blurb: z.string().trim().max(200).nullable().optional(),
  world: z.string().trim().max(40).nullable().optional(),
  kind: z.enum(["world", "rail"]).default("rail"),
  isActive: z.boolean().default(true),
  orderIndex: z.number().int().min(0).default(0),
});

const bannerInput = z.object({
  id: z.string().min(1).optional(),
  slotKey: z.string().trim().min(2, "کلید بنر حداقل ۲ حرف").max(60),
  title: z.string().trim().min(2, "عنوان حداقل ۲ حرف").max(140),
  lead: z.string().trim().min(1).max(400),
  cta: z.string().trim().min(1).max(60),
  href: z.string().trim().min(1).max(200),
  desktop: z.string().trim().min(1).max(300),
  mobile: z.string().trim().min(1).max(300),
  alt: z.string().trim().min(1).max(200),
  isActive: z.boolean().default(true),
  orderIndex: z.number().int().min(0).default(0),
});

const featuredInput = z.object({
  id: z.string().min(1).optional(),
  planId: z.string().trim().min(1),
  reason: z.string().trim().max(240).nullable().optional(),
  isActive: z.boolean().default(true),
  orderIndex: z.number().int().min(0).default(0),
});

const removeInput = z.object({ id: z.string().min(1) });

// ── Write use-cases ──────────────────────────────────────────────────────

/** Create or update a category (upsert by id; create when id is absent). */
export function saveCategory(raw: unknown, actor: ContentActor): ContentCategoryView {
  if (!can(actor, "content.manage")) throw Errors.forbidden();
  const parsed = categoryInput.safeParse(raw);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const input = parsed.data;

  if (isDevContentMode()) {
    const s = devContentStore;
    const norm = canonicalSlug(input.slug);
    for (const c of s.categories.values()) {
      if (c.id !== input.id && canonicalSlug(c.slug) === norm) {
        throw Errors.conflict("این نامک قبلاً استفاده شده است");
      }
    }
    const now = Date.now();
    let cat: DevContentCategory;
    if (input.id) {
      const existing = s.categories.get(input.id);
      if (!existing) throw Errors.notFound("دسته پیدا نشد");
      existing.slug = input.slug;
      existing.title = input.title;
      existing.blurb = input.blurb ?? null;
      existing.world = input.world ?? null;
      existing.kind = input.kind;
      existing.isActive = input.isActive;
      existing.orderIndex = input.orderIndex;
      existing.updatedAt = now;
      cat = existing;
    } else {
      cat = {
        id: devId("cat"),
        slug: input.slug,
        title: input.title,
        blurb: input.blurb ?? null,
        world: input.world ?? null,
        kind: input.kind,
        isActive: input.isActive,
        orderIndex: input.orderIndex,
        createdAt: now,
        updatedAt: now,
      };
      s.categories.set(cat.id, cat);
    }
    return toCategoryView(cat);
  }
  throw Errors.internal();
}

/** Create or update a banner (upsert by slotKey; create when id is absent). */
export function saveBanner(raw: unknown, actor: ContentActor): ContentBannerView {
  if (!can(actor, "content.manage")) throw Errors.forbidden();
  const parsed = bannerInput.safeParse(raw);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const input = parsed.data;

  if (isDevContentMode()) {
    const s = devContentStore;
    const now = Date.now();
    // slotKey uniqueness (canonicalized), excluding the row being edited.
    const norm = canonicalSlug(input.slotKey);
    for (const b of s.banners.values()) {
      if (b.id !== input.id && canonicalSlug(b.slotKey) === norm) {
        throw Errors.conflict("این کلید بنر قبلاً استفاده شده است");
      }
    }
    let banner: DevContentBanner;
    if (input.id) {
      const existing = s.banners.get(input.id);
      if (!existing) throw Errors.notFound("بنر پیدا نشد");
      Object.assign(existing, {
        slotKey: input.slotKey,
        title: input.title,
        lead: input.lead,
        cta: input.cta,
        href: input.href,
        desktop: input.desktop,
        mobile: input.mobile,
        alt: input.alt,
        isActive: input.isActive,
        orderIndex: input.orderIndex,
        updatedAt: now,
      });
      banner = existing;
    } else {
      banner = {
        id: devId("bnr"),
        slotKey: input.slotKey,
        title: input.title,
        lead: input.lead,
        cta: input.cta,
        href: input.href,
        desktop: input.desktop,
        mobile: input.mobile,
        alt: input.alt,
        isActive: input.isActive,
        orderIndex: input.orderIndex,
        createdAt: now,
        updatedAt: now,
      };
      s.banners.set(banner.id, banner);
    }
    return toBannerView(banner);
  }
  throw Errors.internal();
}

/** Pin a plan as featured (upsert by planId). */
export function setFeatured(raw: unknown, actor: ContentActor): ContentFeaturedView {
  if (!can(actor, "content.manage")) throw Errors.forbidden();
  const parsed = featuredInput.safeParse(raw);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const input = parsed.data;

  if (isDevContentMode()) {
    const s = devContentStore;
    const now = Date.now();
    const existing = [...s.featured.values()].find((f) => f.planId === input.planId);
    let feat: DevContentFeatured;
    if (existing) {
      existing.reason = input.reason ?? null;
      existing.isActive = input.isActive;
      existing.orderIndex = input.orderIndex;
      existing.updatedAt = now;
      feat = existing;
    } else {
      feat = {
        id: devId("feat"),
        planId: input.planId,
        reason: input.reason ?? null,
        isActive: input.isActive,
        orderIndex: input.orderIndex,
        createdAt: now,
        updatedAt: now,
      };
      s.featured.set(feat.id, feat);
    }
    return toFeaturedView(feat);
  }
  throw Errors.internal();
}

/** Un-pin a featured plan (hard remove — a featured list has no archive). */
export function removeFeatured(raw: unknown, actor: ContentActor): { id: string } {
  if (!can(actor, "content.manage")) throw Errors.forbidden();
  const parsed = removeInput.safeParse(raw);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const { id } = parsed.data;

  if (isDevContentMode()) {
    if (!devContentStore.featured.delete(id)) throw Errors.notFound("پلن ویژه پیدا نشد");
    return { id };
  }
  throw Errors.internal();
}

// ── Read models ──────────────────────────────────────────────────────────

function toCategoryView(c: DevContentCategory): ContentCategoryView {
  return {
    id: c.id,
    slug: c.slug,
    title: c.title,
    blurb: c.blurb,
    world: c.world,
    kind: c.kind,
    isActive: c.isActive,
    orderIndex: c.orderIndex,
  };
}

function toBannerView(b: DevContentBanner): ContentBannerView {
  return {
    id: b.id,
    slotKey: b.slotKey,
    title: b.title,
    lead: b.lead,
    cta: b.cta,
    href: b.href,
    desktop: b.desktop,
    mobile: b.mobile,
    alt: b.alt,
    isActive: b.isActive,
    orderIndex: b.orderIndex,
  };
}

function toFeaturedView(f: DevContentFeatured): ContentFeaturedView {
  return {
    id: f.id,
    planId: f.planId,
    reason: f.reason,
    isActive: f.isActive,
    orderIndex: f.orderIndex,
  };
}

/** Active categories, in display order (public read — powers home + discover). */
export function listActiveCategories(): ContentCategoryView[] {
  if (!isDevContentMode()) return [];
  return [...devContentStore.categories.values()]
    .filter((c) => c.isActive)
    .sort((a, b) => a.orderIndex - b.orderIndex)
    .map(toCategoryView);
}

/** Active banners, in display order (public read — powers the home hero). */
export function listActiveBanners(): ContentBannerView[] {
  if (!isDevContentMode()) return [];
  return [...devContentStore.banners.values()]
    .filter((b) => b.isActive)
    .sort((a, b) => a.orderIndex - b.orderIndex)
    .map(toBannerView);
}

/** Active featured pins, in display order (public read). */
export function listActiveFeatured(): ContentFeaturedView[] {
  if (!isDevContentMode()) return [];
  return [...devContentStore.featured.values()]
    .filter((f) => f.isActive)
    .sort((a, b) => a.orderIndex - b.orderIndex)
    .map(toFeaturedView);
}

/** Full admin snapshot — every record (active + inactive), for the admin panel. */
export function getContentSnapshot(): ContentSnapshot {
  const asOf = new Date().toISOString();
  if (!isDevContentMode()) {
    return { mode: "live", asOf, categories: [], banners: [], featured: [] };
  }
  const byOrder = (a: { orderIndex: number }, b: { orderIndex: number }) => a.orderIndex - b.orderIndex;
  return {
    mode: "demo",
    asOf,
    categories: [...devContentStore.categories.values()].sort(byOrder).map(toCategoryView),
    banners: [...devContentStore.banners.values()].sort(byOrder).map(toBannerView),
    featured: [...devContentStore.featured.values()].sort(byOrder).map(toFeaturedView),
  };
}
