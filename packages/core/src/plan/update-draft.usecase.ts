import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, plan as planTable, planLocation as planLocationTable } from "@planchie/db";
import { Errors } from "@planchie/shared";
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
  visibility: z.enum(["public", "private"]).optional(),
  priceModel: z.enum(["free", "paid"]).optional(),
  joinPolicy: z.enum(["open", "approval", "invite_only"]).optional(),
  hostModel: z.enum(["individual", "organizer", "organization"]).optional(),
  capacity: z.number().int().positive().nullable().optional(),
  timezone: z.string().trim().max(64).optional(),
  startsAt: isoDate.optional(),
  endsAt: isoDate.optional(),
  location: z
    .object({
      venueName: z.string().trim().max(160).nullable(),
      addressBand: z.string().trim().max(240).nullable(),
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
      throw Errors.conflict("فقط پیش‌نویس قابل ویرایش است.");
    }
    const nextPrice = input.priceModel ?? p.priceModel;
    const nextCapacity = input.capacity !== undefined ? input.capacity : p.capacity;
    if (nextPrice === "paid" && (nextCapacity === null || nextCapacity === undefined)) {
      throw Errors.validation({
        capacity: "پلن پولی باید ظرفیت مشخص داشته باشد یا تأیید صریح میزبان.",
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
      ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
      ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
      ...(input.startsAt !== undefined ? { startsAt: input.startsAt } : {}),
      ...(input.endsAt !== undefined ? { endsAt: input.endsAt } : {}),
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
    })
    .from(planTable)
    .where(and(eq(planTable.id, id), isNull(planTable.deletedAt)))
    .limit(1);

  if (!current) throw Errors.notFound("پلن");
  if (current.hostId !== ctx.userId) {
    throw Errors.forbidden();
  }
  if (current.status !== "draft") {
    throw Errors.conflict("فقط پیش‌نویس قابل ویرایش است.");
  }

  const nextPrice = input.priceModel ?? current.priceModel;
  const nextCapacity = input.capacity !== undefined ? input.capacity : current.capacity;
  if (nextPrice === "paid" && nextCapacity === null) {
    throw Errors.validation({
      capacity: "پلن پولی باید ظرفیت مشخص داشته باشد یا تأیید صریح میزبان.",
    });
  }

  const { location, ...planFields } = input;
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  for (const [k, v] of Object.entries(planFields)) {
    if (v !== undefined) patch[k] = v;
  }

  await db.update(planTable).set(patch).where(eq(planTable.id, id));

  if (location !== undefined) {
    // Upsert the location row (planId is its PK).
    await db
      .insert(planLocationTable)
      .values({
        planId: id,
        venueName: location?.venueName ?? null,
        addressBand: location?.addressBand ?? null,
      })
      .onConflictDoUpdate({
        target: planLocationTable.planId,
        set: {
          venueName: location?.venueName ?? null,
          addressBand: location?.addressBand ?? null,
        },
      });
  }

  return { id };
}
