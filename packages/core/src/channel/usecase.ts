import { z } from "zod";
import { Errors } from "@planchie/shared";
import { artChoiceSchema } from "../artwork/validate";
import { createChannel } from "./channel.domain";
import {
  devCreateChannel,
  devGetChannelByHandle,
  devListChannelsByOwner,
  isChannelDevMode,
  type DevChannel,
} from "./dev-store";

/**
 * Channel (group) use-cases — create + list.
 *
 * The domain rules (handle canonicalization, name/visibility/join validation)
 * live in `channel.domain.ts`; this layer adds persistence and the uniqueness
 * check. A group is a Channel (CIMO phase 1): a permanent collection that hosts
 * many plans, distinct from a single Plan.
 */

export const createChannelInputSchema = z.object({
  handle: z.string().min(1),
  name: z.string().min(1),
  description: z.string().max(500).nullable().optional(),
  visibility: z.enum(["public", "private", "secret"]).default("public"),
  joinPolicy: z.enum(["open", "approval", "invite_only"]).default("open"),
  /** Group emblem (J1–J4): explicit sticker choice, or null for auto. */
  artChoice: artChoiceSchema.nullable().optional(),
});

/** Input type (before defaults) — visibility/joinPolicy are optional to callers. */
export type CreateChannelInput = z.input<typeof createChannelInputSchema>;

export interface ChannelSummary {
  id: string;
  handle: string;
  name: string;
  description: string | null;
  visibility: string;
  joinPolicy: string;
  artChoice: unknown;
  createdAt: Date;
}

function toSummary(c: DevChannel): ChannelSummary {
  return {
    id: c.id,
    handle: c.handle,
    name: c.name,
    description: c.description,
    visibility: c.visibility,
    joinPolicy: c.joinPolicy,
    artChoice: c.artChoice,
    createdAt: new Date(c.createdAt),
  };
}

export async function createGroup(
  input: CreateChannelInput,
  ctx: { userId: string },
): Promise<{ id: string; handle: string }> {
  const result = createChannelInputSchema.safeParse(input);
  if (!result.success) {
    throw Errors.invalid("اطلاعات گروه نامعتبر است.");
  }
  const parsed = result.data;

  // Domain validation (canonical handle, name length, enum membership).
  const decision = createChannel({
    handle: parsed.handle,
    name: parsed.name,
    visibility: parsed.visibility,
    joinPolicy: parsed.joinPolicy,
  });
  if (!decision.ok) throw Errors.invalid(decision.message_fa);

  if (isChannelDevMode()) {
    // Handle uniqueness — the DB has a unique index; mirror it here.
    if (devGetChannelByHandle(decision.handle)) {
      throw Errors.invalid("این نشانی (@) قبلاً استفاده شده است.");
    }
    const created = devCreateChannel({
      ownerId: ctx.userId,
      handle: decision.handle,
      name: decision.name,
      description: parsed.description?.trim() || null,
      visibility: decision.visibility,
      joinPolicy: decision.joinPolicy,
      artChoice: parsed.artChoice ?? null,
    });
    return { id: created.id, handle: created.handle };
  }

  // Real mode: DB persistence is wired in the DB phase (CI). The domain rules
  // above already ran, so the shape is identical.
  throw Errors.internal();
}

/** Groups the current user owns. */
export async function listMyGroups(ctx: { userId: string }): Promise<ChannelSummary[]> {
  if (isChannelDevMode()) {
    return devListChannelsByOwner(ctx.userId).map(toSummary);
  }
  return [];
}
