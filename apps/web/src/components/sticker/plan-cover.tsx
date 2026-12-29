"use client";

/**
 * PlanCover — the plan's cover artwork, resolved deterministically from the
 * sticker index (J1). Two modes:
 *
 * - `editable`: shows the resolved cover + its *why* («پیشنهاد خودکار بر اساس
 *   موضوع …») + a «تغییر تصویر» button that opens the StickerPicker (which
 *   offers auto / none / explicit sticker).
 * - read-only (`editable={false}`): just the cover, for the live preview.
 *
 * The index is loaded once and cached in `loadStickerIndex`, so a page that
 * renders both modes still fetches it a single time.
 */
import { useEffect, useMemo, useState } from "react";
import { resolveArt, type ArtChoice, type ResolvedArt } from "@planchie/core/artwork";
import { loadStickerIndex, toLookup, type StickerIndexData } from "@/lib/stickers";
import { EntityArtwork } from "./entity-artwork";
import { StickerPicker } from "./sticker-picker";

export interface PlanCoverProps {
  world: string | null;
  topic: string | null;
  value: ArtChoice | null;
  onChange?: (choice: ArtChoice) => void;
  editable?: boolean;
  /** Plan id — lets an uploaded cover resolve to the live-gated media route. */
  planId?: string | null;
  /** Emblem size in px. */
  size?: number;
}

export function PlanCover({
  world,
  topic,
  value,
  onChange,
  editable = true,
  planId,
  size = 96,
}: PlanCoverProps) {
  const [data, setData] = useState<StickerIndexData | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    loadStickerIndex()
      .then((d) => {
        if (alive) setData(d);
      })
      .catch(() => {
        /* picker stays on auto/none; art simply won't render */
      });
    return () => {
      alive = false;
    };
  }, []);

  const art: ResolvedArt | null = useMemo(() => {
    if (!data) return null;
    const mediaUrl =
      value?.kind === "upload" && planId ? `/api/plans/${planId}/media/${value.key}` : null;
    return resolveArt(toLookup(data), {
      surface: "plan",
      world,
      topic: topic?.trim() || null,
      choice: value ?? undefined,
      mediaUrl,
    });
  }, [data, world, topic, value, planId]);

  return (
    <div className="plan-cover">
      <div className="plan-cover__art" style={{ width: size, height: size }}>
        {art && art.src ? (
          <EntityArtwork art={art} priority={!editable} />
        ) : (
          <span className="plan-cover__empty" aria-hidden="true">
            …
          </span>
        )}
      </div>

      {editable && (
        <>
          <button type="button" className="btn btn--ghost" onClick={() => setOpen(true)}>
            تغییر تصویر
          </button>
          {art && <span className="plan-cover__reason subtle">{art.reason}</span>}
          {open && (
            <StickerPicker
              surface="plan"
              topic={topic}
              world={world}
              current={value}
              onSelect={(choice) => onChange?.(choice)}
              onClose={() => setOpen(false)}
            />
          )}
        </>
      )}
    </div>
  );
}
