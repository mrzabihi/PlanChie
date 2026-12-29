/**
 * PlanCoverServer — the server-rendered plan cover for read-only surfaces
 * (plan detail, share cards). Unlike the client `PlanCover`, it resolves the
 * artwork at render time from the generated index, so the sticker is present
 * in the first HTML paint (no JS, no hydration flash, crawlable).
 *
 * Resolution order mirrors `resolveArt`:
 *   1. an explicit sticker choice (the host's pick) — wins outright;
 *   2. the surface default (a neutral «تجربه» compass).
 * Upload/none choices render nothing (the caller shows its own placeholder).
 */
import { resolveArt, type ArtChoice } from "@planchie/core/artwork";
import { stickerIndexForServer } from "@/lib/sticker-assets";

export interface PlanCoverServerProps {
  world: string | null;
  topic: string | null;
  value: ArtChoice | null;
  /** Plan id — lets an uploaded cover resolve to the live-gated media route. */
  planId?: string | null;
  size?: number;
}

export function PlanCoverServer({ world, topic, value, planId, size = 120 }: PlanCoverServerProps) {
  const mediaUrl =
    value?.kind === "upload" && planId
      ? `/api/plans/${planId}/media/${value.key}`
      : null;
  const art = resolveArt(stickerIndexForServer(), {
    surface: "plan",
    world,
    topic: topic?.trim() || null,
    choice: value ?? undefined,
    mediaUrl,
  });

  if (!art.src) return null;

  return (
    <div className="plan-cover plan-cover--static" style={{ width: size, height: size }}>
      <img
        src={art.src}
        alt={art.alt || "تصویر پلن"}
        width={size}
        height={size}
        className="sticker-art"
        decoding="async"
      />
    </div>
  );
}
