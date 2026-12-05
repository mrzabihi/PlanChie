import { z } from "zod";
import { db, plan as planTable, planLocation as planLocationTable } from "@planchie/db";
import { Errors } from "@planchie/shared";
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
  visibility: z.enum(["public", "private"]).default("public"),
  priceModel: z.enum(["free", "paid"]).default("free"),
  joinPolicy: z.enum(["open", "approval", "invite_only"]).default("open"),
  hostModel: z.enum(["individual", "organizer", "organization"]).default("individual"),
  capacity: z.number().int().positive().nullable().optional(),
  timezone: z.string().trim().max(64).optional(),
  startsAt: z.string().datetime({ offset: true }).nullable().optional(),
  endsAt: z.string().datetime({ offset: true }).nullable().optional(),
  location: z
    .object({
      venueName: z.string().trim().max(160).nullable(),
      addressBand: z.string().trim().max(240).nullable(),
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
      capacity: "پلن پولی باید ظرفیت مشخص داشته باشد یا تأیید صریح میزبان.",
    });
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
      status: "draft",
      capacity: input.capacity ?? null,
      timezone: input.timezone ?? "Asia/Tehran",
      startsAt: input.startsAt ?? null,
      endsAt: input.endsAt ?? null,
      location: input.location ?? null,
    });
    return { id: created.id };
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
      status: "draft",
      capacity: input.capacity ?? null,
      timezone: input.timezone ?? "Asia/Tehran",
      startsAt: input.startsAt ? new Date(input.startsAt) : null,
      endsAt: input.endsAt ? new Date(input.endsAt) : null,
    })
    .returning({ id: planTable.id });

  if (!row) throw Errors.internal();

  if (input.location) {
    await db.insert(planLocationTable).values({
      planId: row.id,
      venueName: input.location.venueName ?? null,
      addressBand: input.location.addressBand ?? null,
    });
  }

  return { id: row.id };
}
