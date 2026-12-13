import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  plan as planTable,
  planLocation as planLocationTable,
  priceTier as priceTierTable,
} from "@planchie/db";
import { Errors } from "@planchie/shared";
import { artChoiceSchema } from "../artwork/validate";
import { devGetPlan, devUpdatePlan, isDevPlanMode } from "./dev-store";

/**
 * Update a DRAFT plan (R2). Only the host, only while status = draft —
 * a published plan must go through cancel/re-publish, never silent edits.
 */

const isoDate = z.string().datetime({ offset: true }).nullable();

export const updateDraftInput = z.object({
  title: z.string().trim().min(3, "عنوان باید حداقل ۳ حرف باشد").max(120).optional(),
  description: z.string().trim().max(4000).nullable().optional(),
  world: z.string().trim().max(40).nullable().optional(),
  deliveryMode: z.enum(["onsite", "online", "hybrid"]).optional(),
  visibility: z.enum(["public", "private", "confidential"]).optional(),
  priceModel: z.enum(["free", "paid"]).optional(),
  /** Price in integer Rial (IRR minor unit); null clears the price. */
  amount: z.number().int().nonnegative().nullable().optional(),
  currency: z.enum(["IRR"]).optional(),
  joinPolicy: z.enum(["open", "approval", "invite_only"]).optional(),
  hostModel: z.enum(["individual", "organizer", "organization"]).optional(),
  timing: z.enum(["moment", "schedule"]).optional(),
  scope: z.enum(["self", "group", "community", "tribe"]).optional(),
  capacity: z.number().int().positive().nullable().optional(),
  timezone: z.string().trim().max(64).optional(),
  startsAt: isoDate.optional(),
  endsAt: isoDate.optional(),
  /**
   * Sticker artwork (J1): update/clear the cover choice. `null` clears to auto.
   */
  artChoice: artChoiceSchema.nullable().optional(),
  /** Wizard resume: the last reached step (0–4). */
  draftStep: z.number().int().min(0).max(4).nullable().optional(),
  /** Online/hybrid meeting or broadcast link (owner directive 2026-12-13). */
  meetingLink: z.string().trim().url("لینک جلسه معتبر نیست").max(2000).nullable().optional(),
  meetingLinkRevealAt: isoDate.optional(),
  ageMin: z.number().int().min(0).max(120).nullable().optional(),
  ageMax: z.number().int().min(0).max(120).nullable().optional(),
  requiresGuardian: z.boolean().optional(),
  physicalLevel: z.enum(["easy", "moderate", "hard", "extreme"]).nullable().optional(),
  location: z
    .object({
      venueName: z.string().trim().max(160).nullable(),
      addressBand: z.string().trim().max(240).nullable(),
      addressExact: z.string().trim().max(500).nullable().optional(),
      addressRevealAt: isoDate.optional(),
      lat: z.number().min(-90).max(90).nullable().optional(),
      lng: z.number().min(-180).max(180).nullable().optional(),
    })
    .nullable()
    .optional(),
});

export type UpdateDraftInput = z.infer<typeof updateDraftInput>;

export interface UpdateDraftContext {
  userId: string;
}

export async function updateDraftPlan(
  id: string,
  rawInput: unknown,
  ctx: UpdateDraftContext,
): Promise<{ id: string }> {
  const parsed = updateDraftInput.safeParse(rawInput);
  if (!parsed.success) {
    throw Errors.validation(parsed.error.flatten());
  }
  const input = parsed.data;

  // ── Dev (no DB) path ────────────────────────────────────────────────
  if (isDevPlanMode()) {
    const p = devGetPlan(id);
    if (!p) throw Errors.notFound("پلن");
    if (p.hostId !== ctx.userId) throw Errors.forbidden();
    if (p.status !== "draft") {
      throw Errors.conflict("فقط پیش‌نویس قابل ویرایش است");
    }
    const nextPrice = input.priceModel ?? p.priceModel;
    const nextCapacity = input.capacity !== undefined ? input.capacity : p.capacity;
    if (nextPrice === "paid" && (nextCapacity === null || nextCapacity === undefined)) {
      throw Errors.validation({
        capacity: "پلن پولی باید ظرفیت مشخص داشته باشد یا تأیید صریح میزبان",
      });
    }
    const nextScope = input.scope ?? p.scope;
    const nextVisibility = input.visibility ?? p.visibility;
    if (nextScope === "self" && nextVisibility === "public" && nextPrice === "paid") {
      throw Errors.validation({
        scope: "پلن شخصی نمی‌تواند بلیت عمومی بفروشد؛ اول آن را به پلن گروهی تبدیل کن",
      });
    }
    devUpdatePlan(id, {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.world !== undefined ? { world: input.world } : {}),
      ...(input.deliveryMode !== undefined ? { deliveryMode: input.deliveryMode } : {}),
      ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
      ...(input.priceModel !== undefined ? { priceModel: input.priceModel } : {}),
      ...(input.joinPolicy !== undefined ? { joinPolicy: input.joinPolicy } : {}),
      ...(input.hostModel !== undefined ? { hostModel: input.hostModel } : {}),
      ...(input.timing !== undefined ? { timing: input.timing } : {}),
      ...(input.scope !== undefined ? { scope: input.scope } : {}),
      ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
      ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
      ...(input.startsAt !== undefined ? { startsAt: input.startsAt } : {}),
      ...(input.endsAt !== undefined ? { endsAt: input.endsAt } : {}),
      ...(input.meetingLink !== undefined ? { meetingLink: input.meetingLink } : {}),
      ...(input.meetingLinkRevealAt !== undefined
        ? { meetingLinkRevealAt: input.meetingLinkRevealAt }
        : {}),
      ...(input.ageMin !== undefined ? { ageMin: input.ageMin } : {}),
      ...(input.ageMax !== undefined ? { ageMax: input.ageMax } : {}),
      ...(input.requiresGuardian !== undefined
        ? { requiresGuardian: input.requiresGuardian }
        : {}),
      ...(input.physicalLevel !== undefined ? { physicalLevel: input.physicalLevel } : {}),
      ...(input.artChoice !== undefined ? { artChoice: input.artChoice } : {}),
      ...(input.amount !== undefined ? { amount: input.amount } : {}),
      ...(input.currency !== undefined ? { currency: input.currency } : {}),
      ...(input.draftStep !== undefined ? { draftStep: input.draftStep } : {}),
      ...(input.location !== undefined ? { location: input.location } : {}),
    });
    return { id };
  }

  // ── DB path ─────────────────────────────────────────────────────────
  const [current] = await db
    .select({
      hostId: planTable.hostId,
      status: planTable.status,
      priceModel: planTable.priceModel,
      capacity: planTable.capacity,
      scope: planTable.scope,
      visibility: planTable.visibility,
    })
    .from(planTable)
    .where(and(eq(planTable.id, id), isNull(planTable.deletedAt)))
    .limit(1);

  if (!current) throw Errors.notFound("پلن");
  if (current.hostId !== ctx.userId) {
    throw Errors.forbidden();
  }
  if (current.status !== "draft") {
    throw Errors.conflict("فقط پیش‌نویس قابل ویرایش است");
  }

  const nextPrice = input.priceModel ?? current.priceModel;
  const nextCapacity = input.capacity !== undefined ? input.capacity : current.capacity;
  if (nextPrice === "paid" && nextCapacity === null) {
    throw Errors.validation({
      capacity: "پلن پولی باید ظرفیت مشخص داشته باشد یا تأیید صریح میزبان",
    });
  }

  // Domain rule (0004): self + public + paid is invalid — reject before write.
  const nextScope = input.scope ?? current.scope;
  const nextVisibility = input.visibility ?? current.visibility;
  if (nextScope === "self" && nextVisibility === "public" && nextPrice === "paid") {
    throw Errors.validation({
      scope: "پلن شخصی نمی‌تواند بلیت عمومی بفروشد؛ اول آن را به پلن گروهی تبدیل کن",
    });
  }

  // amount/currency live on price_tier, not on plan — pull them out of the
  // plan patch and write the tier separately below.
  const { location, amount, currency, ...planFields } = input;
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  for (const [k, v] of Object.entries(planFields)) {
    if (v === undefined) continue;
    // ISO strings for timestamp columns must become Date objects for Drizzle.
    if (k === "startsAt" || k === "endsAt" || k === "meetingLinkRevealAt") {
      patch[k] = v === null ? null : new Date(v as string);
    } else {
      patch[k] = v;
    }
  }

  await db.update(planTable).set(patch).where(eq(planTable.id, id));

  // Price tier sync: a paid plan with an amount keeps exactly one default
  // tier (upsert by plan_id); free plans and cleared amounts remove it.
  // Fires when the amount/currency changes OR the price model flips.
  if (amount !== undefined || currency !== undefined || input.priceModel !== undefined) {
    const nextPrice = input.priceModel ?? current.priceModel;
    const [existing] = await db
      .select({ id: priceTierTable.id, amount: priceTierTable.amount })
      .from(priceTierTable)
      .where(eq(priceTierTable.planId, id))
      .limit(1);

    // The effective amount: an explicit value wins; otherwise keep the tier's
    // current amount (a priceModel-only flip must not wipe the price).
    const effectiveAmount = amount !== undefined ? amount : (existing?.amount ?? null);

    if (nextPrice === "paid" && effectiveAmount != null) {
      if (existing) {
        await db
          .update(priceTierTable)
          .set({ amount: effectiveAmount, ...(currency !== undefined ? { currency } : {}) })
          .where(eq(priceTierTable.id, existing.id));
      } else {
        await db.insert(priceTierTable).values({
          planId: id,
          name: "بلیت",
          amount: effectiveAmount,
          currency: currency ?? "IRR",
        });
      }
    } else if (existing) {
      await db.delete(priceTierTable).where(eq(priceTierTable.planId, id));
    }
  }

  if (location !== undefined) {
    // Upsert the location row (planId is its PK).
    await db
      .insert(planLocationTable)
      .values({
        planId: id,
        venueName: location?.venueName ?? null,
        addressBand: location?.addressBand ?? null,
        addressExact: location?.addressExact ?? null,
        addressRevealAt: location?.addressRevealAt ? new Date(location.addressRevealAt) : null,
        lat: location?.lat != null ? location.lat.toFixed(6) : null,
        lng: location?.lng != null ? location.lng.toFixed(6) : null,
      })
      .onConflictDoUpdate({
        target: planLocationTable.planId,
        set: {
          venueName: location?.venueName ?? null,
          addressBand: location?.addressBand ?? null,
          addressExact: location?.addressExact ?? null,
          addressRevealAt: location?.addressRevealAt ? new Date(location.addressRevealAt) : null,
          lat: location?.lat != null ? location.lat.toFixed(6) : null,
          lng: location?.lng != null ? location.lng.toFixed(6) : null,
        },
      });
  }

  return { id };
}
