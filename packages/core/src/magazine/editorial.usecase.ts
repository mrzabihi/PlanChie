/**
 * Magazine editorial workflow — the vertical-slice use-cases.
 *
 * Spec: PlanChie-Magazine-CLI.md §7 (workflow), §14 (vertical slice order).
 *
 * Workflow: draft → submitted → needs_revision | approved → scheduled | published
 *           → archived | stopped
 *
 * Invariants enforced here (and in SQL 0005):
 *  1. An author can NEVER publish directly — only an editor with the
 *     magazine.publish permission can. (Acceptance scenario 2.)
 *  2. Editing approved content creates a NEW version; the previous version
 *     stays live until the next one is approved.
 *  3. Publishing is idempotent — the same (article, version) publishes once.
 *  4. A service editor (دبیر سرویس) can only review their own category.
 *  5. The author sees the review note but NEVER the internal note.
 */
import { z } from "zod";
import { Errors } from "@planchie/shared";
import { devGetUser } from "../auth/dev-store";
import {
  devId,
  devMagazineStore,
  isDevMagazineMode,
  type DevMagazineArticle,
} from "./dev-store";
import { sanitizeBodyHtml } from "./sanitize";

// ── Permissions ─────────────────────────────────────────────────────────
// The effective permission is checked SERVER-SIDE in the API layer; here we
// model the atomic capabilities (spec §11). Default-deny.

export type MagazinePermission =
  | "article.create"
  | "article.edit.own"
  | "article.review.category"
  | "article.publish"
  | "article.unpublish"
  | "homepage.publish"
  | "story.review.submitted"
  | "media.upload"
  | "media.reprocess"
  | "league.manage"
  | "league.judge"
  | "league.score.adjust"
  | "league.result.finalize";

export interface MagazineActor {
  userId: string;
  /** Atomic permissions granted to this actor for this request. */
  permissions: MagazinePermission[];
  /** For دبیر سرویس: the single category they may review. */
  reviewCategory?: string | null;
}

function can(actor: MagazineActor, perm: MagazinePermission): boolean {
  return actor.permissions.includes(perm);
}

// ── Input schemas ────────────────────────────────────────────────────────

export const createArticleInput = z.object({
  title: z.string().trim().min(3, "عنوان باید حداقل ۳ حرف باشد").max(160),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "نامک فقط حروف انگلیسی کوچک و خط تیره"),
  lead: z.string().trim().max(400).optional(),
  bodyHtml: z.string().min(1, "متن مطلب خالی است").max(200_000),
  contentType: z
    .enum([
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
    ])
    .default("article"),
  origin: z.enum(["editorial", "member", "editor_pick", "sponsored"]).default("editorial"),
  mediaFormat: z.enum(["text", "video", "gallery", "mixed"]).default("text"),
  world: z.string().trim().max(40).optional(),
  city: z.string().trim().max(60).optional(),
  topic: z.string().trim().max(60).optional(),
  readingMinutes: z.number().int().min(1).max(120).optional(),
  coverCredit: z.string().trim().max(160).optional(),
  planIdeaTitle: z.string().trim().max(120).optional(),
  planIdeaWorld: z.string().trim().max(40).optional(),
  planIdeaDescription: z.string().trim().max(1000).optional(),
});

export type CreateArticleInput = z.infer<typeof createArticleInput>;

export const submitForReviewInput = z.object({
  articleId: z.string().min(1),
  note: z.string().trim().max(1000).optional(),
});

export const reviewInput = z.object({
  articleId: z.string().min(1),
  decision: z.enum(["approve", "needs_revision", "reject"]),
  reviewNote: z.string().trim().max(2000).optional(),
  internalNote: z.string().trim().max(2000).optional(),
});

export const publishInput = z.object({
  articleId: z.string().min(1),
  /** Optional future publish time; absent = publish now. */
  scheduledFor: z.string().datetime({ offset: true }).optional(),
});

export const editArticleInput = z.object({
  articleId: z.string().min(1),
  title: z.string().trim().min(3).max(160).optional(),
  lead: z.string().trim().max(400).optional(),
  bodyHtml: z.string().min(1).max(200_000).optional(),
  reviewNote: z.string().trim().max(2000).optional(),
});

// ── Use-cases ────────────────────────────────────────────────────────────

/** Author saves a draft. First save = draft status, version 1. */
export async function createMagazineArticle(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<{ id: string; slug: string; status: string; versionNo: number }> {
  if (!can(actor, "article.create")) {
    throw Errors.forbidden();
  }
  const parsed = createArticleInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const input = parsed.data;

  if (isDevMagazineMode()) {
    const s = devMagazineStore;
    for (const a of s.articles.values()) {
      if (a.slug === input.slug && a.status !== "archived") {
        throw Errors.validation({ slug: "این نامک قبلاً استفاده شده است" });
      }
    }
    const articleId = devId("mag");
    const versionId = devId("magver");
    const now = Date.now();
    s.articles.set(articleId, {
      id: articleId,
      authorId: actor.userId,
      slug: input.slug,
      contentType: input.contentType,
      origin: input.origin,
      mediaFormat: input.mediaFormat,
      status: "draft",
      audience: "public",
      isSponsored: input.origin === "sponsored",
      sponsorName: null,
      title: input.title,
      lead: input.lead ?? null,
      coverCredit: input.coverCredit ?? null,
      world: input.world ?? null,
      city: input.city ?? null,
      topic: input.topic ?? null,
      readingMinutes: input.readingMinutes ?? null,
      currentVersionId: null,
      pendingVersionId: null,
      planIdeaTitle: input.planIdeaTitle ?? null,
      planIdeaWorld: input.planIdeaWorld ?? null,
      planIdeaDescription: input.planIdeaDescription ?? null,
      publishedAt: null,
      scheduledFor: null,
      createdAt: now,
      updatedAt: now,
    });
    s.versions.set(versionId, {
      id: versionId,
      articleId,
      versionNo: 1,
      // Server-side allowlist sanitize — the only write path, so reads stay safe.
      bodyHtml: sanitizeBodyHtml(input.bodyHtml),
      createdBy: actor.userId,
      reviewNote: null,
      internalNote: null,
      createdAt: now,
    });
    return { id: articleId, slug: input.slug, status: "draft", versionNo: 1 };
  }

  // DB path — production. (The vertical slice runs on the dev store locally;
  // the DB tables exist via migration 0005 and are exercised in CI.)
  throw Errors.internal();
}

/** Author submits a draft for editorial review. */
export async function submitMagazineArticleForReview(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<{ status: string }> {
  const parsed = submitForReviewInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());

  if (isDevMagazineMode()) {
    const article = devMagazineStore.articles.get(parsed.data.articleId);
    if (!article) throw Errors.notFound("مطلب پیدا نشد");
    if (article.authorId !== actor.userId) throw Errors.forbidden();
    if (article.status !== "draft" && article.status !== "needs_revision") {
      throw Errors.validation({ status: "فقط پیش‌نویس یا مطلب برگشتی قابل ارسال است" });
    }
    article.status = "submitted";
    article.updatedAt = Date.now();
    return { status: "submitted" };
  }
  throw Errors.internal();
}

/** Editor reviews a submitted article. Category-scoped for دبیر سرویس. */
export async function reviewMagazineArticle(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<{ status: string }> {
  const parsed = reviewInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const { articleId, decision, reviewNote, internalNote } = parsed.data;

  if (!can(actor, "article.review.category")) {
    throw Errors.forbidden();
  }

  if (isDevMagazineMode()) {
    const s = devMagazineStore;
    const article = s.articles.get(articleId);
    if (!article) throw Errors.notFound("مطلب پیدا نشد");
    if (article.status !== "submitted" && article.pendingVersionId === null) {
      throw Errors.validation({ status: "مطلب در صف بررسی نیست" });
    }
    // دبیر سرویس: only their own category (world axis in this slice)
    if (actor.reviewCategory && article.world !== actor.reviewCategory) {
      throw Errors.forbidden();
    }
    // The reviewer never reviews their own article
    if (article.authorId === actor.userId) {
      throw Errors.forbidden();
    }

    // Spec §7: an edit of a LIVE article creates a pending version. Reviewing
    // it decides the pending version's fate while v_current stays live.
    if (article.pendingVersionId) {
      const pending = s.versions.get(article.pendingVersionId);
      if (pending) {
        pending.reviewNote = reviewNote ?? null;
        pending.internalNote = internalNote ?? null;
      }
      if (decision === "approve") {
        if (pending) {
          article.currentVersionId = pending.id;
          // Same-version idempotency, same as publish: (article, version) once.
          s.publishedKeys.add(`${article.id}:${pending.id}`);
        }
        article.pendingVersionId = null;
        article.updatedAt = Date.now();
        return { status: "published" };
      }
      if (decision === "needs_revision") {
        article.updatedAt = Date.now();
        return { status: "needs_revision" };
      }
      // reject: the new version dies, the live version keeps serving.
      article.pendingVersionId = null;
      article.updatedAt = Date.now();
      return { status: "stopped" };
    }

    // Attach notes to the current version (author sees reviewNote only)
    const version = [...s.versions.values()]
      .filter((v) => v.articleId === articleId)
      .sort((a, b) => b.versionNo - a.versionNo)[0];
    if (version) {
      version.reviewNote = reviewNote ?? null;
      version.internalNote = internalNote ?? null;
    }

    article.status =
      decision === "approve" ? "approved" : decision === "needs_revision" ? "needs_revision" : "stopped";
    article.updatedAt = Date.now();
    return { status: article.status };
  }
  throw Errors.internal();
}

/**
 * Editor publishes an APPROVED article. Idempotent per (article, version):
 * two concurrent publishes create exactly one publication.
 * Authors cannot call this — article.publish is an editor permission.
 */
export async function publishMagazineArticle(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<{ status: string; publishedAt: string; alreadyPublished: boolean }> {
  const parsed = publishInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());

  if (!can(actor, "article.publish")) {
    throw Errors.forbidden();
  }

  if (isDevMagazineMode()) {
    const s = devMagazineStore;
    const article = s.articles.get(parsed.data.articleId);
    if (!article) throw Errors.notFound("مطلب پیدا نشد");

    const version = [...s.versions.values()]
      .filter((v) => v.articleId === article.id)
      .sort((a, b) => b.versionNo - a.versionNo)[0];
    if (!version) throw Errors.internal();

    // Idempotency: the same (article, version) publishes exactly once.
    // Checked BEFORE the status gate so a re-publish of a live article
    // returns alreadyPublished instead of a status error.
    const publishKey = `${article.id}:${version.id}`;
    if (s.publishedKeys.has(publishKey)) {
      return {
        status: "published",
        publishedAt: new Date(article.publishedAt ?? Date.now()).toISOString(),
        alreadyPublished: true,
      };
    }

    if (article.status !== "approved" && article.status !== "scheduled") {
      throw Errors.validation({
        status: "فقط مطلب تأییدشده قابل انتشار است — نویسنده نمی‌تواند مستقیم منتشر کند",
      });
    }
    s.publishedKeys.add(publishKey);

    article.status = "published";
    article.currentVersionId = version.id;
    article.publishedAt = Date.now();
    article.updatedAt = Date.now();
    return {
      status: "published",
      publishedAt: new Date(article.publishedAt).toISOString(),
      alreadyPublished: false,
    };
  }
  throw Errors.internal();
}

/**
 * Edit an article. If the article is published/approved, the edit creates a
 * NEW version that must go through review again — the live version stays
 * untouched until the new one is approved (spec §7).
 */
export async function editMagazineArticle(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<{ versionNo: number; status: string }> {
  const parsed = editArticleInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const { articleId, title, lead, bodyHtml, reviewNote } = parsed.data;

  if (isDevMagazineMode()) {
    const s = devMagazineStore;
    const article = s.articles.get(articleId);
    if (!article) throw Errors.notFound("مطلب پیدا نشد");

    const isOwner = article.authorId === actor.userId;
    const isEditor = can(actor, "article.review.category");
    if (!isOwner && !isEditor) throw Errors.forbidden();
    if (isOwner && !isEditor && !can(actor, "article.edit.own")) {
      throw Errors.forbidden();
    }

    const versions = [...s.versions.values()]
      .filter((v) => v.articleId === articleId)
      .sort((a, b) => b.versionNo - a.versionNo);
    const latest = versions[0];
    if (!latest) throw Errors.internal();

    if (title !== undefined) article.title = title;
    if (lead !== undefined) article.lead = lead;

    // A live article with a pending version (in review or back for revision):
    // the author edits THAT pending version in place — no third version.
    if (article.pendingVersionId) {
      const pending = s.versions.get(article.pendingVersionId);
      if (!pending) throw Errors.internal();
      if (bodyHtml !== undefined) pending.bodyHtml = sanitizeBodyHtml(bodyHtml);
      if (reviewNote !== undefined) pending.reviewNote = reviewNote;
      article.updatedAt = Date.now();
      return { versionNo: pending.versionNo, status: "submitted" };
    }

    const wasLive = article.status === "published" || article.status === "approved";
    if (wasLive) {
      // New version; the live version stays until this one is approved.
      const versionId = devId("magver");
      s.versions.set(versionId, {
        id: versionId,
        articleId,
        versionNo: latest.versionNo + 1,
        bodyHtml: bodyHtml !== undefined ? sanitizeBodyHtml(bodyHtml) : latest.bodyHtml,
        createdBy: actor.userId,
        reviewNote: reviewNote ?? null,
        internalNote: null,
        createdAt: Date.now(),
      });
      if (article.status === "published") {
        // Keep serving the live version; the new one waits in the queue.
        article.pendingVersionId = versionId;
        article.updatedAt = Date.now();
        return { versionNo: latest.versionNo + 1, status: "submitted" };
      }
      // Approved but unpublished: the edit must re-enter review.
      article.status = "submitted";
      article.updatedAt = Date.now();
      return { versionNo: latest.versionNo + 1, status: "submitted" };
    }

    // Draft/needs_revision: edit in place (same version).
    if (bodyHtml !== undefined) latest.bodyHtml = sanitizeBodyHtml(bodyHtml);
    if (reviewNote !== undefined) latest.reviewNote = reviewNote;
    article.updatedAt = Date.now();
    return { versionNo: latest.versionNo, status: article.status };
  }
  throw Errors.internal();
}

// ── Read models ──────────────────────────────────────────────────────────

export interface MagazineArticleView {
  id: string;
  slug: string;
  title: string;
  lead: string | null;
  bodyHtml: string;
  contentType: string;
  origin: string;
  status: string;
  world: string | null;
  city: string | null;
  readingMinutes: number | null;
  coverCredit: string | null;
  planIdeaTitle: string | null;
  planIdeaWorld: string | null;
  planIdeaDescription: string | null;
  authorId: string;
  /** Bylines: the author's display name (dev) — resolution is best-effort. */
  authorLabel: string | null;
  publishedAt: string | null;
  versionNo: number;
  reviewNote: string | null;
  /** A newer version is awaiting review while this one keeps serving. */
  pendingReview: boolean;
}

function authorLabelFor(authorId: string, origin: string): string | null {
  if (origin === "editorial" || origin === "editor_pick") return "تحریریه پلن‌چیه؟";
  if (isDevMagazineMode()) {
    return devGetUser(authorId)?.displayName ?? "عضو پلن‌چیه؟";
  }
  return "عضو پلن‌چیه؟";
}

function toView(a: DevMagazineArticle, bodyHtml: string, versionNo: number, reviewNote: string | null): MagazineArticleView {
  return {
    id: a.id,
    slug: a.slug,
    title: a.title,
    lead: a.lead,
    bodyHtml,
    contentType: a.contentType,
    origin: a.origin,
    status: a.status,
    world: a.world,
    city: a.city,
    readingMinutes: a.readingMinutes,
    coverCredit: a.coverCredit,
    planIdeaTitle: a.planIdeaTitle,
    planIdeaWorld: a.planIdeaWorld,
    planIdeaDescription: a.planIdeaDescription,
    authorId: a.authorId,
    authorLabel: authorLabelFor(a.authorId, a.origin),
    publishedAt: a.publishedAt ? new Date(a.publishedAt).toISOString() : null,
    versionNo,
    reviewNote,
    pendingReview: a.pendingVersionId !== null,
  };
}

/** Public read: ONLY published articles are ever returned. */
export async function getPublishedArticle(slug: string): Promise<MagazineArticleView | null> {
  if (isDevMagazineMode()) {
    const s = devMagazineStore;
    const article = [...s.articles.values()].find(
      (a) => a.slug === slug && a.status === "published",
    );
    if (!article) return null;
    const version = s.versions.get(article.currentVersionId ?? "");
    if (!version) return null;
    return toView(article, version.bodyHtml, version.versionNo, null);
  }
  return null;
}

/** Public read by id — same rule as by slug: ONLY published articles. */
export async function getPublishedArticleById(id: string): Promise<MagazineArticleView | null> {
  if (isDevMagazineMode()) {
    const s = devMagazineStore;
    const article = s.articles.get(id);
    if (!article || article.status !== "published") return null;
    const version = s.versions.get(article.currentVersionId ?? "");
    if (!version) return null;
    return toView(article, version.bodyHtml, version.versionNo, null);
  }
  return null;
}

/** List published articles (front page / latest feed). */
export async function listPublishedArticles(limit = 20): Promise<MagazineArticleView[]> {
  if (isDevMagazineMode()) {
    const s = devMagazineStore;
    return [...s.articles.values()]
      .filter((a) => a.status === "published")
      .sort((a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0))
      .slice(0, limit)
      .map((a) => {
        const v = s.versions.get(a.currentVersionId ?? "");
        return toView(a, v?.bodyHtml ?? "", v?.versionNo ?? 1, null);
      });
  }
  return [];
}

/** Author's own list (drafts + submitted + published, with review notes). */
export async function listMyArticles(userId: string): Promise<MagazineArticleView[]> {
  if (isDevMagazineMode()) {
    const s = devMagazineStore;
    return [...s.articles.values()]
      .filter((a) => a.authorId === userId)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((a) => {
        const versions = [...s.versions.values()]
          .filter((v) => v.articleId === a.id)
          .sort((x, y) => y.versionNo - x.versionNo);
        const v = versions[0];
        // The author sees the review note but NEVER the internal note.
        return toView(a, v?.bodyHtml ?? "", v?.versionNo ?? 1, v?.reviewNote ?? null);
      });
  }
  return [];
}

/** Editor's review queue (submitted only). */
export async function listReviewQueue(actor: MagazineActor): Promise<MagazineArticleView[]> {
  if (!can(actor, "article.review.category")) {
    throw Errors.forbidden();
  }
  if (isDevMagazineMode()) {
    const s = devMagazineStore;
    return [...s.articles.values()]
      .filter(
        (a) =>
          (a.status === "submitted" || a.pendingVersionId !== null) &&
          a.authorId !== actor.userId &&
          (!actor.reviewCategory || a.world === actor.reviewCategory),
      )
      .sort((a, b) => a.updatedAt - b.updatedAt)
      .map((a) => {
        const versions = [...s.versions.values()]
          .filter((v) => v.articleId === a.id)
          .sort((x, y) => y.versionNo - x.versionNo);
        const v = versions[0];
        return toView(a, v?.bodyHtml ?? "", v?.versionNo ?? 1, v?.reviewNote ?? null);
      });
  }
  return [];
}

/**
 * Staff overview — every article with its newest version, for the editorial
 * admin panel (publish tab, showcase placement). Requires article.publish.
 * Review notes are included; internal notes stay out of views by design.
 */
export async function listStaffArticles(actor: MagazineActor): Promise<MagazineArticleView[]> {
  if (!can(actor, "article.publish")) {
    throw Errors.forbidden();
  }
  if (isDevMagazineMode()) {
    const s = devMagazineStore;
    return [...s.articles.values()]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((a) => {
        const versions = [...s.versions.values()]
          .filter((v) => v.articleId === a.id)
          .sort((x, y) => y.versionNo - x.versionNo);
        const v = versions[0];
        return toView(a, v?.bodyHtml ?? "", v?.versionNo ?? 1, v?.reviewNote ?? null);
      });
  }
  throw Errors.internal();
}
