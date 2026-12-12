/**
 * StickerImage / Sticker — the two sticker-rendering primitives.
 *
 * StickerImage renders a public sticker asset (`/brand/stickers/v1/…`) with a
 * transparent-friendly `object-fit: contain` (never cropped — see the asset
 * inventory finding: the WebPs are fully transparent and must float, not be
 * `object-fit: cover`ed).
 *
 * `Sticker` resolves an id → asset via a `StickerLookup` and drops gracefully
 * to `null` when the id is not in the index (defensive against a stale ref).
 */
import type { StickerLookup } from "../../lib/stickers";

const STICKER_BASE = "/brand/stickers/v1/";

export interface StickerImageProps {
  src: string;
  alt: string;
  /** Rendered size in px (width = height = size). */
  size?: number;
  className?: string;
  priority?: boolean;
}

export function StickerImage({
  src,
  alt,
  size = 96,
  className = "",
  priority = false,
}: StickerImageProps) {
  return (
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      draggable={false}
      className={className ? `sticker-img ${className}` : "sticker-img"}
    />
  );
}

export interface StickerProps {
  id: number;
  lookup: StickerLookup;
  size?: number;
  /** Render the 96px icon (faster) instead of the 320px WebP. */
  useIcon?: boolean;
  className?: string;
}

export function Sticker({ id, lookup, size = 96, useIcon = false, className = "" }: StickerProps) {
  const meta = lookup.get(id);
  if (!meta) return null;
  const rel = useIcon ? (meta.icon ?? meta.path) : (meta.path ?? meta.icon);
  if (!rel) return null;
  return (
    <StickerImage
      src={`${STICKER_BASE}${rel}`}
      alt={meta.fa}
      size={size}
      className={className}
    />
  );
}
