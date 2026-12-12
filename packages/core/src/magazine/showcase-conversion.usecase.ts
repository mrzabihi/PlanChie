/**
 * Magazine showcase (ویترین) + reader→plan-creator conversion.
 *
 * Spec: PlanChie-Magazine-CLI.md §5 (showcase slots), §12 (conversion KPI),
 * §14 (vertical slice: admin showcases → user enters → user creates a plan →
 * the conversion report updates).
 *
 * Invariants:
 *  - Only PUBLISHED articles can occupy a showcase slot (never a draft).
 *  - Conversion events dedupe per (article, user, event) — a duplicate
 *    request never changes the report (acceptance scenario 9).
 *  - The conversion rate formula: attributable unique readers who published
 *    a draft within 7 days ÷ attributable unique readers, × 100. Zero
 *    denominator and incomplete windows are reported explicitly, never
 *    shown as 0%.
 */
import { z } from "zod";
import { Errors } from "@planchie/shared";
import { devId, devMagazineStore, isDevMagazineMode } from "./dev-store";
import type { MagazineActor } from "./editorial.usecase";

// ── Showcase ─────────────────────────────────────────────────────────────

export const setShowcaseSlotInput = z.object({
  slotKey: z
    .string()
    .regex(/^[a-z0-9_]+$/, "کلید جایگاه فقط حروف انگلیسی کوچک و زیرخط"),
  articleId: z.string().min(1),
  priority: z.number().int().min(0).max(100).optional(),
});

export interface ShowcaseSlotView {
  slotKey: string;
  articleId: string;
  articleSlug: string;
  articleTitle: string;
  priority: number;
}

/** Admin/editor places a PUBLISHED article into a showcase slot. */
export async function setShowcaseSlot(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<ShowcaseSlotView> {
  if (!actor.permissions.includes("homepage.publish")) {
    throw Errors.forbidden();
  }
  const parsed = setShowcaseSlotInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const { slotKey, articleId, priority } = parsed.data;

  if (isDevMagazineMode()) {
    const s = devMagazineStore;
    const article = s.articles.get(articleId);
    if (!article) throw Errors.notFound("مطلب پیدا نشد");
    if (article.status !== "published") {
      throw Errors.validation({
        status: "فقط مطلب منتشرشده در ویترین قرار می‌گیرد",
      });
    }
    // Upsert by slotKey. Important: rows may live under map keys that differ
    // from their `id` field (legacy seed rows), so we must reuse the *key*
    // we found the slot under — writing under `existing.id` would leave the
    // original key pointing at the old article and create a duplicate slot.
    let id = devId("slot");
    for (const [key, row] of s.showcase.entries()) {
      if (row.slotKey === slotKey) {
        id = key;
        break;
      }
    }
    const existing = s.showcase.get(id);
    s.showcase.set(id, {
      id,
      slotKey,
      articleId,
      source: "manual",
      priority: priority ?? existing?.priority ?? 0,
      isActive: true,
      updatedBy: actor.userId,
      updatedAt: Date.now(),
    });
    return {
      slotKey,
      articleId,
      articleSlug: article.slug,
      articleTitle: article.title,
      priority: priority ?? existing?.priority ?? 0,
    };
  }
  throw Errors.internal();
}

/** Public read: the showcase (hero + companions) for the magazine front page. */
export async function getShowcase(): Promise<ShowcaseSlotView[]> {
  if (isDevMagazineMode()) {
    const s = devMagazineStore;
    return [...s.showcase.values()]
      .filter((x) => x.isActive)
      .sort((a, b) => b.priority - a.priority)
      .flatMap((slot) => {
        const article = s.articles.get(slot.articleId);
        if (!article || article.status !== "published") return [];
        return [
          {
            slotKey: slot.slotKey,
            articleId: slot.articleId,
            articleSlug: article.slug,
            articleTitle: article.title,
            priority: slot.priority,
          },
        ];
      });
  }
  return [];
}

// ── Conversion ───────────────────────────────────────────────────────────

export const recordConversionInput = z.object({
  articleId: z.string().min(1),
  event: z.enum(["draft_created", "plan_published"]),
  planId: z.string().min(1).optional(),
});

export interface ConversionReport {
  articleId: string;
  uniqueReaders: number;
  draftCreators: number;
  planPublishers: number;
  conversionRatePct: number | null;
  windowDays: number;
  windowComplete: boolean;
  note: string | null;
}

/**
 * Record a conversion event. Idempotent per (article, user, event):
 * recording the same event twice changes nothing.
 */
export async function recordConversionEvent(
  rawInput: unknown,
  userId: string,
): Promise<{ recorded: boolean; alreadyRecorded: boolean }> {
  const parsed = recordConversionInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const { articleId, event, planId } = parsed.data;

  if (isDevMagazineMode()) {
    const s = devMagazineStore;
    const article = s.articles.get(articleId);
    if (!article) throw Errors.notFound("مطلب پیدا نشد");
    if (article.status !== "published") {
      throw Errors.forbidden();
    }

    const key = `${articleId}:${userId}:${event}`;
    if (s.conversionKeys.has(key)) {
      return { recorded: false, alreadyRecorded: true };
    }
    s.conversionKeys.add(key);
    s.conversions.set(devId("conv"), {
      id: devId("conv"),
      articleId,
      userId,
      event,
      planId: planId ?? null,
      createdAt: Date.now(),
    });
    return { recorded: true, alreadyRecorded: false };
  }
  throw Errors.internal();
}

/**
 * Conversion report for one article (the admin's "چند خواننده این مطلب به
 * ساخت پلن رسیده‌اند" number). The 7-day attribution window is configurable.
 */
export async function getConversionReport(
  articleId: string,
  windowDays = 7,
): Promise<ConversionReport> {
  if (isDevMagazineMode()) {
    const s = devMagazineStore;
    const article = s.articles.get(articleId);
    if (!article) throw Errors.notFound("مطلب پیدا نشد");

    const events = [...s.conversions.values()].filter((c) => c.articleId === articleId);
    const draftCreators = new Set(events.filter((e) => e.event === "draft_created").map((e) => e.userId));
    const planPublishers = new Set(
      events.filter((e) => e.event === "plan_published").map((e) => e.userId),
    );

    // In this slice every reader who acted is "attributable" (they arrived
    // via the article's plan button — the event only fires from that path).
    // A full unique-reader count needs the read-event pipeline (R3+).
    const uniqueReaders = draftCreators.size;
    const windowMs = windowDays * 24 * 60 * 60 * 1000;
    const publishedAt = article.publishedAt ?? Date.now();
    const windowComplete = Date.now() >= publishedAt + windowMs;

    let conversionRatePct: number | null = null;
    let note: string | null = null;
    if (uniqueReaders === 0) {
      note = "هنوز خواننده‌ی قابل انتساب ثبت نشده است";
    } else if (!windowComplete) {
      note = "بازه‌ی هفت‌روزه هنوز کامل نشده است";
    } else {
      conversionRatePct = Math.round((planPublishers.size / uniqueReaders) * 1000) / 10;
    }

    return {
      articleId,
      uniqueReaders,
      draftCreators: draftCreators.size,
      planPublishers: planPublishers.size,
      conversionRatePct,
      windowDays,
      windowComplete,
      note,
    };
  }
  throw Errors.internal();
}
