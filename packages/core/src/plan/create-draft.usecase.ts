import { z } from "zod";
import {
  db,
  plan as planTable,
  planLocation as planLocationTable,
  priceTier as priceTierTable,
} from "@planchie/db";
import { Errors } from "@planchie/shared";
import { artChoiceSchema } from "../artwork/validate";
import { devCreatePlan, isDevPlanMode } from "./dev-store";

/**
 * Create a draft Plan. R1 scope: draft only (no publish yet).
 * Audit is written by the DB trigger on status change; creation is logged here.
 */

export const createDraftInput = z.object({
  title: z.string().trim().min(3, "عنوان باید حداقل ۳ حرف باشد").max(120),
  description: z.string().trim().max(4000).optional(),
  world: z.string().trim().max(40).optional(),
  deliveryMode: z.enum(["onsite", "online", "hybrid"]).default("onsite"),
  visibility: z.enum(["public", "private", "confidential"]).default("public"),
  priceModel: z.enum(["free", "paid"]).default("free"),
  /**
   * Price in integer Rial (IRR minor unit — Rial is the stored unit, Toman is
   * the display unit: 1 Toman = 10 Rial). Only meaningful for a paid plan;
   * a paid draft may still be priceless until the host fills it in, and
   * publication stays R5-gated regardless.
   */
  amount: z.number().int().nonnegative().nullable().optional(),
  currency: z.enum(["IRR"]).default("IRR"),
  joinPolicy: z.enum(["open", "approval", "invite_only"]).default("open"),
  hostModel: z.enum(["individual", "organizer", "organization"]).default("individual"),
  timing: z.enum(["moment", "schedule"]).default("schedule"),
  scope: z.enum(["self", "group", "community", "tribe"]).default("group"),
  capacity: z.number().int().positive().nullable().optional(),
  timezone: z.string().trim().max(64).optional(),
  startsAt: z.string().datetime({ offset: true }).nullable().optional(),
  endsAt: z.string().datetime({ offset: true }).nullable().optional(),
  /**
   * Magazine attribution: id of the article this plan was created from
   * («با این ایده پلن بساز»). Dev ids (mag_…) are lenient; the DB path
   * enforces a UUID because the column is a real FK.
   */
  sourceArticleId: z.string().trim().max(80).optional(),
  /**
   * Sticker artwork (J1): the user's explicit cover choice, or null/omitted
   * for deterministic auto-suggestion. Validated strictly; a malformed value
   * is rejected, never silently dropped.
   */
  artChoice: artChoiceSchema.nullable().optional(),
  /** Wizard resume: the last reached step (0–4). */
  draftStep: z.number().int().min(0).max(4).nullable().optional(),
  /** Online/hybrid meeting or broadcast link (owner directive 2026-12-13). */
  meetingLink: z.string().trim().url("لینک جلسه معتبر نیست").max(2000).nullable().optional(),
  /** ISO instant the meeting link becomes visible; null = reveal at start. */
  meetingLinkRevealAt: z.string().datetime({ offset: true }).nullable().optional(),
  /** Age & physical policy (owner directive 2026-12-13). */
  ageMin: z.number().int().min(0).max(120).nullable().optional(),
  ageMax: z.number().int().min(0).max(120).nullable().optional(),
  requiresGuardian: z.boolean().optional(),
  physicalLevel: z.enum(["easy", "moderate", "hard", "extreme"]).nullable().optional(),
  location: z
    .object({
      venueName: z.string().trim().max(160).nullable(),
      addressBand: z.string().trim().max(240).nullable(),
      addressExact: z.string().trim().max(500).nullable().optional(),
      addressRevealAt: z.string().datetime({ offset: true }).nullable().optional(),
      lat: z.number().min(-90).max(90).nullable().optional(),
      lng: z.number().min(-180).max(180).nullable().optional(),
    })
    .nullable()
    .optional(),
});

export type CreateDraftInput = z.infer<typeof createDraftInput>;

export interface CreateDraftContext {
  userId: string;
}

export async function createDraftPlan(
  rawInput: unknown,
  ctx: CreateDraftContext,
): Promise<{ id: string }> {
  const parsed = createDraftInput.safeParse(rawInput);
  if (!parsed.success) {
    throw Errors.validation(parsed.error.flatten());
  }
  const input = parsed.data;

  // D5: paid + unlimited requires explicit host confirmation — not allowed at draft
  // creation without that flag, so we reject paid+null capacity here.
  if (input.priceModel === "paid" && (input.capacity === null || input.capacity === undefined)) {
    throw Errors.validation({
      capacity: "پلن پولی باید ظرفیت مشخص داشته باشد یا تأیید صریح میزبان",
    });
  }

  // Domain rule (0004): a personal (self) plan cannot sell public tickets —
  // it must become a group/community/tribe plan first.
  if (input.scope === "self" && input.visibility === "public" && input.priceModel === "paid") {
    throw Errors.validation({
      scope: "پلن شخصی نمی‌تواند بلیت عمومی بفروشد؛ اول آن را به پلن گروهی تبدیل کن",
    });
  }

  // Age range must be coherent when both bounds are present.
  if (input.ageMin != null && input.ageMax != null && input.ageMin > input.ageMax) {
    throw Errors.validation({ ageMax: "حداکثر سن نمی‌تواند کمتر از حداقل سن باشد" });
  }

  // ── Dev (no DB) path ────────────────────────────────────────────────
  if (isDevPlanMode()) {
    const created = devCreatePlan({
      hostId: ctx.userId,
      title: input.title,
      description: input.description ?? null,
      world: input.world ?? null,
      deliveryMode: input.deliveryMode,
      visibility: input.visibility,
      priceModel: input.priceModel,
      joinPolicy: input.joinPolicy,
      hostModel: input.hostModel,
      timing: input.timing,
      scope: input.scope,
      status: "draft",
      capacity: input.capacity ?? null,
      timezone: input.timezone ?? "Asia/Tehran",
      startsAt: input.startsAt ?? null,
      endsAt: input.endsAt ?? null,
      location: input.location ?? null,
      meetingLink: input.meetingLink ?? null,
      meetingLinkRevealAt: input.meetingLinkRevealAt ?? null,
      ageMin: input.ageMin ?? null,
      ageMax: input.ageMax ?? null,
      requiresGuardian: input.requiresGuardian ?? false,
      physicalLevel: input.physicalLevel ?? null,
      sourceArticleId: input.sourceArticleId ?? null,
      artChoice: input.artChoice ?? null,
      amount: input.amount ?? null,
      currency: input.currency,
      draftStep: input.draftStep ?? null,
    });
    return { id: created.id };
  }

  // The magazine_article FK is a UUID; reject a non-UUID before the DB does.
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (input.sourceArticleId && !UUID_RE.test(input.sourceArticleId)) {
    throw Errors.validation({ sourceArticleId: "شناسه مطلب نامعتبر است" });
  }

  const [row] = await db
    .insert(planTable)
    .values({
      hostId: ctx.userId,
      title: input.title,
      description: input.description ?? null,
      world: input.world ?? null,
      deliveryMode: input.deliveryMode,
      visibility: input.visibility,
      priceModel: input.priceModel,
      joinPolicy: input.joinPolicy,
      hostModel: input.hostModel,
      timing: input.timing,
      scope: input.scope,
      status: "draft",
      capacity: input.capacity ?? null,
      timezone: input.timezone ?? "Asia/Tehran",
      startsAt: input.startsAt ? new Date(input.startsAt) : null,
      endsAt: input.endsAt ? new Date(input.endsAt) : null,
      meetingLink: input.meetingLink ?? null,
      meetingLinkRevealAt: input.meetingLinkRevealAt ? new Date(input.meetingLinkRevealAt) : null,
      ageMin: input.ageMin ?? null,
      ageMax: input.ageMax ?? null,
      requiresGuardian: input.requiresGuardian ?? false,
      physicalLevel: input.physicalLevel ?? null,
      sourceArticleId: input.sourceArticleId ?? null,
      artChoice: input.artChoice ?? null,
      draftStep: input.draftStep ?? null,
    })
    .returning({ id: planTable.id });

  if (!row) throw Errors.internal();

  if (input.location) {
    await db.insert(planLocationTable).values({
      planId: row.id,
      venueName: input.location.venueName ?? null,
      addressBand: input.location.addressBand ?? null,
      addressExact: input.location.addressExact ?? null,
      addressRevealAt: input.location.addressRevealAt
        ? new Date(input.location.addressRevealAt)
        : null,
      lat: input.location.lat != null ? input.location.lat.toFixed(6) : null,
      lng: input.location.lng != null ? input.location.lng.toFixed(6) : null,
    });
  }

  // Price tier: a paid plan with an explicit amount gets one default tier.
  // Free plans carry no tier (price_model = 'free' is the source of truth).
  if (input.priceModel === "paid" && input.amount != null) {
    await db.insert(priceTierTable).values({
      planId: row.id,
      name: "بلیت",
      amount: input.amount,
      currency: input.currency,
    });
  }

  return { id: row.id };
}
