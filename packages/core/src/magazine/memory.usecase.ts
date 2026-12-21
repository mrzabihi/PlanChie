/**
 * Memory studio (spec §7 «استودیوی خاطرهنویسی و تحریریه»).
 *
 * A memory is PRIVATE-first: the owner writes a private copy (`title`/`body`/
 * `media`) with a private-sharing `audience`. Publishing to the magazine is a
 * SEPARATE, explicit action — `submitMemoryForPublication` records a consent
 * snapshot (its own `publicTitle`/`publicBody`, a version number, and a
 * timestamp). The private copy and the public snapshot never share edits.
 *
 * Invariants enforced here (spec §7 + acceptance §14 #4/#5):
 *  1. First save is always private — never public without explicit consent.
 *  2. Save and submit are independent; `audience:"public"` alone never publishes.
 *  3. Editing the private copy NEVER changes the public snapshot.
 *  4. Public reads return ONLY `status === "published"` memories; a private
 *     memory is unreachable by id, list, or search even when its id is known.
 *  5. Revoking consent immediately removes the public version from reads while
 *     the private copy stays intact.
 */
import { z } from "zod";
import { Errors } from "@planchie/shared";
import {
  devId,
  devMagazineStore,
  isDevMagazineMode,
  type DevMemory,
  type DevMemoryMedia,
  type MemoryAudience,
  type MemoryStatus,
} from "./dev-store";
import type { MagazineActor, MagazinePermission } from "./editorial.usecase";
import { getPlan } from "../plan/get-plan.usecase";

function can(actor: MagazineActor, perm: MagazinePermission): boolean {
  return actor.permissions.includes(perm);
}

function isOwner(memory: DevMemory, actor: MagazineActor): boolean {
  return memory.authorId === actor.userId;
}

const mediaSchema = z
  .object({ kind: z.enum(["photo", "video"]), url: z.string().min(1).max(1000) })
  .array()
  .max(12, "حداکثر ۱۲ رسانه");

// ── Input schemas ────────────────────────────────────────────────────────

export const createMemoryInput = z.object({
  title: z.string().trim().min(1, "عنوان لازم است").max(160),
  body: z.string().trim().min(1, "متن خاطره لازم است").max(10000),
  media: mediaSchema.default([]),
  planId: z.string().min(1).optional(),
  audience: z.enum(["me", "friends", "plan", "group", "public"]).default("me"),
  groupId: z.string().min(1).optional(),
});

export const updateMemoryInput = z.object({
  memoryId: z.string().min(1),
  title: z.string().trim().min(1).max(160).optional(),
  body: z.string().trim().min(1).max(10000).optional(),
  media: mediaSchema.optional(),
  planId: z.string().min(1).nullable().optional(),
  audience: z.enum(["me", "friends", "plan", "group", "public"]).optional(),
  groupId: z.string().min(1).nullable().optional(),
});

export const submitMemoryInput = z.object({
  memoryId: z.string().min(1),
  publicTitle: z.string().trim().min(1, "عنوان عمومی لازم است").max(160),
  publicBody: z.string().trim().min(1, "متن عمومی لازم است").max(10000),
  publicMedia: mediaSchema.default([]),
  /** Explicit consent — validated in the use-case body (a plain boolean here
   *  so the Persian rejection message is exact). */
  consent: z.boolean(),
});

export const memoryIdInput = z.object({ memoryId: z.string().min(1) });

export type CreateMemoryInput = z.infer<typeof createMemoryInput>;

// ── Use-cases ────────────────────────────────────────────────────────────

/**
 * Save a memory. Always private-first (invariant #1): status `private`,
 * audience scoped, no consent snapshot.
 */
export async function createMemory(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<{ id: string; status: MemoryStatus }> {
  if (!actor.userId) throw Errors.forbidden();
  const parsed = createMemoryInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const input = parsed.data;

  if (isDevMagazineMode()) {
    const now = Date.now();
    const memory: DevMemory = {
      id: devId("mem"),
      authorId: actor.userId,
      title: input.title,
      body: input.body,
      media: input.media,
      planId: input.planId ?? null,
      audience: input.audience,
      groupId: input.groupId ?? null,
      status: "private",
      publicTitle: null,
      publicBody: null,
      publicMedia: [],
      consentVersionNo: 0,
      consentAt: null,
      publishedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    devMagazineStore.memories.set(memory.id, memory);
    return { id: memory.id, status: "private" };
  }
  throw Errors.internal();
}

/**
 * Owner edits the PRIVATE copy only (invariant #3). Never touches the public
 * snapshot, status, or consent fields.
 */
export async function updateMemoryPrivate(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<{ id: string; status: MemoryStatus }> {
  if (!actor.userId) throw Errors.forbidden();
  const parsed = updateMemoryInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const { memoryId, ...patch } = parsed.data;

  if (isDevMagazineMode()) {
    const memory = devMagazineStore.memories.get(memoryId);
    if (!memory || !isOwner(memory, actor)) throw Errors.notFound("خاطره پیدا نشد");
    if (patch.title !== undefined) memory.title = patch.title;
    if (patch.body !== undefined) memory.body = patch.body;
    if (patch.media !== undefined) memory.media = patch.media;
    if (patch.planId !== undefined) memory.planId = patch.planId;
    if (patch.audience !== undefined) memory.audience = patch.audience;
    if (patch.groupId !== undefined) memory.groupId = patch.groupId;
    memory.updatedAt = Date.now();
    return { id: memory.id, status: memory.status };
  }
  throw Errors.internal();
}

/**
 * Owner submits for magazine publication. Records a NEW consent snapshot with
 * a version number and timestamp (invariant #2). Resubmission bumps the
 * consent version and returns the memory to `submitted` for review.
 */
export async function submitMemoryForPublication(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<{ id: string; status: MemoryStatus; consentVersionNo: number }> {
  if (!actor.userId) throw Errors.forbidden();
  const parsed = submitMemoryInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  if (!parsed.data.consent) {
    throw Errors.validation({ consent: "برای انتشار عمومی، رضایت صریح لازم است" });
  }
  const { memoryId, publicTitle, publicBody, publicMedia } = parsed.data;

  if (isDevMagazineMode()) {
    const memory = devMagazineStore.memories.get(memoryId);
    if (!memory || !isOwner(memory, actor)) throw Errors.notFound("خاطره پیدا نشد");

    memory.publicTitle = publicTitle;
    memory.publicBody = publicBody;
    memory.publicMedia = publicMedia;
    memory.consentVersionNo += 1;
    memory.consentAt = Date.now();
    memory.status = "submitted";
    memory.updatedAt = Date.now();
    return { id: memory.id, status: "submitted", consentVersionNo: memory.consentVersionNo };
  }
  throw Errors.internal();
}

/**
 * Editorial review of a submitted memory (spec §11 «ناظر جامعه»). Approve →
 * published; reject → rejected (private copy intact, can resubmit).
 */
export async function reviewMemory(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<{ id: string; status: MemoryStatus }> {
  if (!can(actor, "story.review.submitted")) throw Errors.forbidden();
  const parsed = z
    .object({ memoryId: z.string().min(1), decision: z.enum(["approve", "reject"]) })
    .safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const { memoryId, decision } = parsed.data;

  if (isDevMagazineMode()) {
    const memory = devMagazineStore.memories.get(memoryId);
    if (!memory) throw Errors.notFound("خاطره پیدا نشد");
    if (memory.status !== "submitted") {
      throw Errors.validation({ status: "فقط خاطرهٔ در انتظار بررسی قابل داوری است" });
    }
    memory.status = decision === "approve" ? "published" : "rejected";
    if (decision === "approve") memory.publishedAt = Date.now();
    memory.updatedAt = Date.now();
    return { id: memory.id, status: memory.status };
  }
  throw Errors.internal();
}

/**
 * Owner revokes consent (invariant #5). The public version leaves public reads
 * immediately; the private copy is preserved.
 */
export async function revokeMemoryConsent(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<{ id: string; status: MemoryStatus }> {
  if (!actor.userId) throw Errors.forbidden();
  const { memoryId } = memoryIdInput.parse(rawInput);

  if (isDevMagazineMode()) {
    const memory = devMagazineStore.memories.get(memoryId);
    if (!memory || !isOwner(memory, actor)) throw Errors.notFound("خاطره پیدا نشد");
    memory.status = "revoked";
    memory.publishedAt = null;
    memory.updatedAt = Date.now();
    return { id: memory.id, status: "revoked" };
  }
  throw Errors.internal();
}

// ── Read models ──────────────────────────────────────────────────────────

/** Owner's full view — includes the private copy AND consent state. */
export interface MemoryView {
  id: string;
  title: string;
  body: string;
  media: DevMemoryMedia[];
  planId: string | null;
  audience: MemoryAudience;
  groupId: string | null;
  status: MemoryStatus;
  publicTitle: string | null;
  publicBody: string | null;
  consentVersionNo: number;
  consentAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  /**
   * RG02 — artwork for the memory card. When the memory is linked to a plan,
   * this is that plan's persisted art choice; otherwise null (the UI falls
   * back to the memory surface default sticker).
   */
  artChoice: { kind: string; id?: number | null } | null;
  /**
   * RG02 — public URL of the chosen sticker, resolved by the web layer from
   * the sticker registry (never bundled into the client). Null when the
   * memory has no linked plan sticker.
   */
  artSrc?: string | null;
}

/** Public view — ONLY the consented snapshot, never the private copy. */
export interface PublicMemoryView {
  id: string;
  publicTitle: string;
  publicBody: string;
  publicMedia: DevMemoryMedia[];
  authorLabel: string;
  consentVersionNo: number;
  publishedAt: string;
}

function toOwnerView(
  m: DevMemory,
  artChoice: { kind: string; id?: number | null } | null = null,
): MemoryView {
  return {
    id: m.id,
    title: m.title,
    body: m.body,
    media: m.media,
    planId: m.planId,
    audience: m.audience,
    groupId: m.groupId,
    status: m.status,
    publicTitle: m.publicTitle,
    publicBody: m.publicBody,
    consentVersionNo: m.consentVersionNo,
    consentAt: m.consentAt ? new Date(m.consentAt).toISOString() : null,
    publishedAt: m.publishedAt ? new Date(m.publishedAt).toISOString() : null,
    createdAt: new Date(m.createdAt).toISOString(),
    updatedAt: new Date(m.updatedAt).toISOString(),
    artChoice,
  };
}

/**
 * RG02 — resolve the linked plan's persisted art choice for a memory. A
 * missing plan or a plan without an explicit sticker yields null, so the
 * memory card falls back to the memory surface default.
 */
async function memoryArtChoice(
  m: DevMemory,
): Promise<{ kind: string; id?: number | null } | null> {
  if (!m.planId) return null;
  const detail = await getPlan(m.planId).catch(() => null);
  if (!detail?.artChoice) return null;
  return {
    kind: detail.artChoice.kind,
    id: detail.artChoice.kind === "sticker" ? detail.artChoice.id : null,
  };
}

function toPublicView(m: DevMemory): PublicMemoryView {
  return {
    id: m.id,
    publicTitle: m.publicTitle ?? "",
    publicBody: m.publicBody ?? "",
    publicMedia: m.publicMedia,
    // Privacy: never expose the author identity without explicit consent to do
    // so — the public snapshot carries no name by default.
    authorLabel: "خاطرهٔ یکی از اعضای پلن‌چیه؟",
    consentVersionNo: m.consentVersionNo,
    publishedAt: new Date(m.publishedAt ?? Date.now()).toISOString(),
  };
}

/** Owner list — all of their memories regardless of status. */
export async function listMyMemories(userId: string): Promise<MemoryView[]> {
  if (!userId) throw Errors.forbidden();
  if (isDevMagazineMode()) {
    const mine = [...devMagazineStore.memories.values()]
      .filter((m) => m.authorId === userId)
      .sort((a, b) => b.updatedAt - a.updatedAt);
    return Promise.all(mine.map(async (m) => toOwnerView(m, await memoryArtChoice(m))));
  }
  return [];
}

/** Owner read — returns null for anyone else (no existence leak). */
export async function getMyMemory(id: string, userId: string): Promise<MemoryView | null> {
  if (!userId) throw Errors.forbidden();
  if (isDevMagazineMode()) {
    const m = devMagazineStore.memories.get(id);
    if (!m || m.authorId !== userId) return null;
    return toOwnerView(m, await memoryArtChoice(m));
  }
  return null;
}

/**
 * Public read — ONLY published memories (invariant #4). A private/submitted/
 * rejected/revoked memory is unreachable here even with its exact id.
 */
export async function listPublishedMemories(limit = 20): Promise<PublicMemoryView[]> {
  if (isDevMagazineMode()) {
    return [...devMagazineStore.memories.values()]
      .filter((m) => m.status === "published")
      .sort((a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0))
      .slice(0, limit)
      .map(toPublicView);
  }
  return [];
}

/** Public read by id — same rule: only published. */
export async function getPublishedMemory(id: string): Promise<PublicMemoryView | null> {
  if (isDevMagazineMode()) {
    const m = devMagazineStore.memories.get(id);
    if (!m || m.status !== "published") return null;
    return toPublicView(m);
  }
  return null;
}

// ── Dev demo seed ────────────────────────────────────────────────────────

/**
 * Memory demo seed — DEV MODE ONLY, idempotent.
 *
 * One published memory (consent version 1, anonymized author) proving the
 * consent→public flow, and one private memory owned by the same demo author
 * that must NEVER surface publicly. Both are «نمونه».
 */
export function seedMemoryDemo(): void {
  if (!isDevMagazineMode()) return;
  const s = devMagazineStore;
  if (s.memories.size > 0) return;

  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  const demoAuthor = "member_maryam";

  const published: DevMemory = {
    id: devId("mem"),
    authorId: demoAuthor,
    title: "اولین بار که تنها رفتم کتاب‌فروشی",
    body: "متن خصوصی این خاطره — فقط خودم می‌بینم.",
    media: [],
    planId: null,
    audience: "me",
    groupId: null,
    status: "published",
    publicTitle: "یک عصرِ تنها در کتاب‌فروشی",
    publicBody:
      "یک عصر رفتم کتاب‌فروشی، بدون هیچ برنامه‌ای. یک ساعت فقط قفسه‌ها را نگاه کردم و آخرش با یک کتابِ ناخواسته برگشتم. (نمونهٔ توسعه)",
    publicMedia: [],
    consentVersionNo: 1,
    consentAt: now - 2 * day,
    publishedAt: now - 1 * day,
    createdAt: now - 3 * day,
    updatedAt: now - 1 * day,
  };

  const privateOnly: DevMemory = {
    id: devId("mem"),
    authorId: demoAuthor,
    title: "پیاده‌روی شبانه (خصوصی)",
    body: "این خاطره هرگز عمومی نمی‌شود. نمونهٔ توسعه.",
    media: [],
    planId: null,
    audience: "me",
    groupId: null,
    status: "private",
    publicTitle: null,
    publicBody: null,
    publicMedia: [],
    consentVersionNo: 0,
    consentAt: null,
    publishedAt: null,
    createdAt: now - 5 * day,
    updatedAt: now - 5 * day,
  };

  s.memories.set(published.id, published);
  s.memories.set(privateOnly.id, privateOnly);
}
