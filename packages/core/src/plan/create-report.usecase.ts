import { z } from "zod";
import { db, report as reportTable } from "@planchie/db";
import { Errors } from "@planchie/shared";
import { devCreateReport, isDevPlanMode } from "./dev-store";

/**
 * SAFE-001 (R2 base): record a report against a plan.
 * Reporters must be authenticated in R2 (guest reporting with fingerprint +
 * rate-limit arrives with moderation tooling in R6 — never fake it now).
 * The moderation queue itself is R6; R2 only records honestly.
 */

export const createReportInput = z.object({
  // UUID in production; the dev no-DB store uses prefixed ids (devplan_…).
  planId: z.string().min(6).max(64),
  reason: z.enum([
    "wrong_info",
    "inappropriate",
    "spam",
    "safety",
    "other",
  ]),
  details: z.string().trim().max(2000).optional(),
});

export type CreateReportInput = z.infer<typeof createReportInput>;

export interface CreateReportContext {
  userId: string;
}

export async function createReport(
  rawInput: unknown,
  ctx: CreateReportContext,
): Promise<{ id: string }> {
  const parsed = createReportInput.safeParse(rawInput);
  if (!parsed.success) {
    throw Errors.validation(parsed.error.flatten());
  }
  const input = parsed.data;

  // ── Dev (no DB) path ────────────────────────────────────────────────
  if (isDevPlanMode()) {
    const created = devCreateReport({
      reporterId: ctx.userId,
      planId: input.planId,
      reason: input.reason,
      details: input.details ?? null,
    });
    return { id: created.id };
  }

  const [row] = await db
    .insert(reportTable)
    .values({
      reporterId: ctx.userId,
      planId: input.planId,
      reason: input.reason,
      details: input.details ?? null,
    })
    .returning({ id: reportTable.id });

  if (!row) throw Errors.internal();
  return { id: row.id };
}
