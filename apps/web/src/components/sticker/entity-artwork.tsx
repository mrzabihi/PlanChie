/**
 * EntityArtwork — renders a resolved artwork reference for an entity surface
 * (plan cover, group emblem, invite card, memory/passport mark).
 *
 * Takes the output of `resolveArt` (already carries a public `src` + `alt`),
 * so it is index-free and renders with `object-fit: contain` (transparent
 * stickers float; nothing is ever cropped).
 */
import type { ResolvedArt } from "@planchie/core/artwork";

export interface EntityArtworkProps {
  art: ResolvedArt | null;
  className?: string;
  priority?: boolean;
}

export function EntityArtwork({ art, className = "", priority = false }: EntityArtworkProps) {
  if (!art || !art.src) return null;
  return (
    <img
      src={art.src}
      alt={art.alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      draggable={false}
      className={className ? `sticker-art ${className}` : "sticker-art"}
    />
  );
}
