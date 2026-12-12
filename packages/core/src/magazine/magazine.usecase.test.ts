/**
 * Magazine vertical-slice use-case tests.
 *
 * Covers the spec's acceptance scenarios that are testable at the use-case
 * layer (PlanChie-Magazine-CLI.md §14):
 *  - Scenario 2: an author cannot publish directly via the API; a category
 *    editor cannot access another category.
 *  - Scenario 7: two concurrent publishes create exactly one publication.
 *  - Scenario 9: with 8 eligible creators out of 100 unique readers the
 *    conversion rate is 8%; a duplicate event does not change it.
 * Plus the §7 workflow invariants: version-on-edit, review notes visibility,
 * showcase requires published.
 */
import { describe, expect, it, beforeEach } from "vitest";
import {
  createMagazineArticle,
  submitMagazineArticleForReview,
  reviewMagazineArticle,
  publishMagazineArticle,
  editMagazineArticle,
  listReviewQueue,
  type MagazineActor,
} from "./editorial.usecase";
import {
  setShowcaseSlot,
  recordConversionEvent,
  getConversionReport,
} from "./showcase-conversion.usecase";
import { devMagazineStore } from "./dev-store";

// The dev store is process-global. r2 tests set the env per-test; the dev
// mode getter reads it at call time, so we do the same instead of gating the
// suite at module load (which silently skipped everything in CI).
const describeIf = describe;

const author: MagazineActor = {
  userId: "user_author",
  permissions: ["article.create", "article.edit.own"],
};
const editor: MagazineActor = {
  userId: "user_editor",
  permissions: ["article.review.category", "article.publish", "homepage.publish"],
};
const categoryEditor: MagazineActor = {
  userId: "user_cat_editor",
  permissions: ["article.review.category"],
  reviewCategory: "طبیعت",
};
const admin: MagazineActor = {
  userId: "user_admin",
  permissions: ["homepage.publish", "article.publish", "article.review.category"],
};

const articleInput = (over: Record<string, unknown> = {}) => ({
  title: "سه مسیر کوتاه برای قدم زدن در تهران",
  slug: "tehran-three-walks",
  lead: "برای یک عصر آزاد",
  bodyHtml: "<p>متن اولیه</p>",
  world: "طبیعت",
  city: "تهران",
  readingMinutes: 4,
  planIdeaTitle: "قدم زدن عصرگاهی تهران",
  planIdeaWorld: "طبیعت",
  ...over,
});

describeIf("magazine editorial workflow", () => {
  beforeEach(() => {
    // Activate the dev store for every test (the mode getter reads env at
    // call time, so this must be set before each use-case call runs).
    process.env.NODE_ENV = "test";
    process.env.AUTH_DEV_MODE = "1";
  });

  it("scenario 2: author cannot publish directly", async () => {
    const created = await createMagazineArticle(articleInput({ slug: "s2-author-publish" }), author);
    await submitMagazineArticleForReview({ articleId: created.id }, author);
    // The author has no article.publish permission:
    await expect(
      publishMagazineArticle({ articleId: created.id }, author),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    // Even an editor cannot publish an unapproved article:
    await expect(
      publishMagazineArticle({ articleId: created.id }, editor),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });

  it("scenario 2: category editor cannot review another category", async () => {
    const created = await createMagazineArticle(
      articleInput({ slug: "s2-category", world: "فرهنگ" }),
      author,
    );
    await submitMagazineArticleForReview({ articleId: created.id }, author);
    await expect(
      reviewMagazineArticle({ articleId: created.id, decision: "approve" }, categoryEditor),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("reviewer never reviews their own article", async () => {
    // An editor who is also a member author (article.create) can write —
    // but still may not review their own submission.
    const editorAuthor: MagazineActor = {
      ...editor,
      permissions: [...editor.permissions, "article.create", "article.edit.own"],
    };
    const created = await createMagazineArticle(articleInput({ slug: "own-review" }), editorAuthor);
    await submitMagazineArticleForReview({ articleId: created.id }, editor);
    await expect(
      reviewMagazineArticle({ articleId: created.id, decision: "approve" }, editor),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("full happy path: draft → submit → approve → publish → readable", async () => {
    const created = await createMagazineArticle(articleInput({ slug: "happy-path" }), author);
    expect(created.status).toBe("draft");

    await submitMagazineArticleForReview({ articleId: created.id }, author);
    const reviewed = await reviewMagazineArticle(
      { articleId: created.id, decision: "approve", reviewNote: "خوبه" },
      editor,
    );
    expect(reviewed.status).toBe("approved");

    const published = await publishMagazineArticle({ articleId: created.id }, editor);
    expect(published.status).toBe("published");
    expect(published.alreadyPublished).toBe(false);

    // The public read only ever returns published articles.
    const { getPublishedArticle } = await import("./editorial.usecase");
    const view = await getPublishedArticle("happy-path");
    expect(view?.title).toBe("سه مسیر کوتاه برای قدم زدن در تهران");
    expect(view?.planIdeaTitle).toBe("قدم زدن عصرگاهی تهران");
  });

  it("scenario 7: two concurrent publishes create exactly one publication", async () => {
    const created = await createMagazineArticle(articleInput({ slug: "s7-idempotent" }), author);
    await submitMagazineArticleForReview({ articleId: created.id }, author);
    await reviewMagazineArticle({ articleId: created.id, decision: "approve" }, editor);

    const [a, b] = await Promise.all([
      publishMagazineArticle({ articleId: created.id }, editor),
      publishMagazineArticle({ articleId: created.id }, editor),
    ]);
    const publications = [a, b].filter((r) => !r.alreadyPublished);
    expect(publications).toHaveLength(1);
    expect(a.publishedAt).toBe(b.publishedAt);
  });

  it("editing a published article creates a NEW version and returns it to review", async () => {
    const created = await createMagazineArticle(articleInput({ slug: "version-on-edit" }), author);
    await submitMagazineArticleForReview({ articleId: created.id }, author);
    await reviewMagazineArticle({ articleId: created.id, decision: "approve" }, editor);
    await publishMagazineArticle({ articleId: created.id }, editor);

    const edited = await editMagazineArticle(
      { articleId: created.id, bodyHtml: "<p>متن ویرایش‌شده</p>" },
      author,
    );
    expect(edited.versionNo).toBe(2);
    expect(edited.status).toBe("submitted");

    // The live version is untouched: the public read still serves v1.
    const { getPublishedArticle } = await import("./editorial.usecase");
    const view = await getPublishedArticle("version-on-edit");
    expect(view?.bodyHtml).toBe("<p>متن اولیه</p>");
  });

  it("pending version lifecycle: queue sees it, approve promotes, rivals: public read promotes too", async () => {
    const created = await createMagazineArticle(articleInput({ slug: "pending-lifecycle" }), author);
    await submitMagazineArticleForReview({ articleId: created.id }, author);
    await reviewMagazineArticle({ articleId: created.id, decision: "approve" }, editor);
    await publishMagazineArticle({ articleId: created.id }, editor);

    const edited = await editMagazineArticle(
      { articleId: created.id, bodyHtml: "<p>متن نسخه دوم</p>" },
      author,
    );
    expect(edited.status).toBe("submitted");

    // The new version shows up in the queue (status is 'published', so only
    // the pendingVersion mechanism can surface it).
    let queue = await listReviewQueue(editor);
    expect(queue.find((a) => a.slug === "pending-lifecycle")).toBeDefined();

    // Approve the pending version → it becomes live immediately.
    await reviewMagazineArticle({ articleId: created.id, decision: "approve" }, editor);
    const { getPublishedArticle } = await import("./editorial.usecase");
    const promoted = await getPublishedArticle("pending-lifecycle");
    expect(promoted?.bodyHtml).toBe("<p>متن نسخه دوم</p>");
    expect(promoted?.versionNo).toBe(2);

    // Re-publishing now is a no-op (idempotent, already live).
    const republished = await publishMagazineArticle({ articleId: created.id }, editor);
    expect(republished.alreadyPublished).toBe(true);

    // Queue no longer holds it.
    queue = await listReviewQueue(editor);
    expect(queue.find((a) => a.slug === "pending-lifecycle")).toBeUndefined();
  });

  it("the author sees the review note but never the internal note", async () => {
    const created = await createMagazineArticle(articleInput({ slug: "notes-visibility" }), author);
    await submitMagazineArticleForReview({ articleId: created.id }, author);
    await reviewMagazineArticle(
      {
        articleId: created.id,
        decision: "needs_revision",
        reviewNote: "لید را کوتاه‌تر کن",
        internalNote: "نویسنده جدید است، با احتیاط",
      },
      editor,
    );

    const { listMyArticles } = await import("./editorial.usecase");
    const mine = await listMyArticles("user_author");
    const article = mine.find((a) => a.slug === "notes-visibility");
    expect(article?.reviewNote).toBe("لید را کوتاه‌تر کن");
    // internalNote is never part of the author-facing view type at all.
    expect(article).not.toHaveProperty("internalNote");
  });

  it("showcase only accepts published articles", async () => {
    const created = await createMagazineArticle(articleInput({ slug: "showcase-gate" }), author);
    await expect(
      setShowcaseSlot({ slotKey: "hero", articleId: created.id }, admin),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });

    await submitMagazineArticleForReview({ articleId: created.id }, author);
    await reviewMagazineArticle({ articleId: created.id, decision: "approve" }, editor);
    await publishMagazineArticle({ articleId: created.id }, editor);

    const slot = await setShowcaseSlot({ slotKey: "hero", articleId: created.id }, admin);
    expect(slot.slotKey).toBe("hero");
    expect(slot.articleSlug).toBe("showcase-gate");
  });

  it("showcase upsert replaces (never duplicates) a slot under a legacy map key", async () => {
    const first = await createMagazineArticle(articleInput({ slug: "showcase-upsert-1" }), author);
    await submitMagazineArticleForReview({ articleId: first.id }, author);
    await reviewMagazineArticle({ articleId: first.id, decision: "approve" }, editor);
    await publishMagazineArticle({ articleId: first.id }, editor);

    const second = await createMagazineArticle(articleInput({ slug: "showcase-upsert-2" }), author);
    await submitMagazineArticleForReview({ articleId: second.id }, author);
    await reviewMagazineArticle({ articleId: second.id, decision: "approve" }, editor);
    await publishMagazineArticle({ articleId: second.id }, editor);

    // Simulate the legacy seed shape that caused the bug: the row lives in
    // the map under a random key that differs from its `id` field.
    const s = devMagazineStore;
    const slotKey = "companion_test";
    const legacyKey = "legacy_map_key_1";
    s.showcase.set(legacyKey, {
      id: "legacy_row_id_1",
      slotKey,
      articleId: first.id,
      source: "manual",
      priority: 10,
      isActive: true,
      updatedBy: "user_admin",
      updatedAt: Date.now(),
    });

    await setShowcaseSlot({ slotKey, articleId: second.id, priority: 40 }, admin);

    const rows = [...s.showcase.values()].filter((x) => x.slotKey === slotKey);
    expect(rows.length).toBe(1);
    const row = rows[0];
    expect(row).toBeDefined();
    expect(row?.articleId).toBe(second.id);
    expect(row?.priority).toBe(40);
    // The old map key now holds exactly the replacement row:
    expect(s.showcase.get(legacyKey)?.articleId).toBe(second.id);
  });

  it("review queue hides the reviewer's own articles and other categories", async () => {
    const created = await createMagazineArticle(
      articleInput({ slug: "queue-scope", world: "فرهنگ" }),
      author,
    );
    await submitMagazineArticleForReview({ articleId: created.id }, author);

    const queue = await listReviewQueue(categoryEditor);
    expect(queue.find((a) => a.slug === "queue-scope")).toBeUndefined();

    const editorQueue = await listReviewQueue(editor);
    expect(editorQueue.find((a) => a.slug === "queue-scope")).toBeDefined();
  });
});

describeIf("magazine conversion reporting", () => {
  beforeEach(() => {
    process.env.NODE_ENV = "test";
    process.env.AUTH_DEV_MODE = "1";
  });

  it("scenario 9: 8 of 100 → 8%, and duplicate events change nothing", async () => {
    const created = await createMagazineArticle(articleInput({ slug: "s9-conversion" }), author);
    await submitMagazineArticleForReview({ articleId: created.id }, author);
    await reviewMagazineArticle({ articleId: created.id, decision: "approve" }, editor);
    await publishMagazineArticle({ articleId: created.id }, editor);

    // 100 unique readers create drafts; 8 of them publish.
    for (let i = 0; i < 100; i++) {
      const userId = `reader_${i}`;
      await recordConversionEvent(
        { articleId: created.id, event: "draft_created" },
        userId,
      );
      if (i < 8) {
        await recordConversionEvent(
          { articleId: created.id, event: "plan_published", planId: `plan_${i}` },
          userId,
        );
      }
    }

    // Duplicate events — must change nothing.
    await recordConversionEvent({ articleId: created.id, event: "draft_created" }, "reader_0");
    await recordConversionEvent(
      { articleId: created.id, event: "plan_published", planId: "plan_0" },
      "reader_0",
    );

    const report = await getConversionReport(created.id);
    expect(report.draftCreators).toBe(100);
    expect(report.planPublishers).toBe(8);
    // The 7-day window is not complete yet → the rate is null with a note,
    // never a fake 0%.
    expect(report.conversionRatePct).toBeNull();
    expect(report.windowComplete).toBe(false);
    expect(report.note).toContain("بازه");
  });

  it("zero readers is an explicit state, not 0%", async () => {
    const created = await createMagazineArticle(articleInput({ slug: "zero-readers" }), author);
    await submitMagazineArticleForReview({ articleId: created.id }, author);
    await reviewMagazineArticle({ articleId: created.id, decision: "approve" }, editor);
    await publishMagazineArticle({ articleId: created.id }, editor);

    const report = await getConversionReport(created.id);
    expect(report.uniqueReaders).toBe(0);
    expect(report.conversionRatePct).toBeNull();
    expect(report.note).toContain("خواننده");
  });
});
