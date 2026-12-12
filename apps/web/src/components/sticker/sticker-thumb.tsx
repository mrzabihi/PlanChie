/**
 * StickerThumb — a small, read-only sticker for list/card surfaces (e.g. the
 * host's plan ledger). It resolves the plan's explicit sticker id against the
 * real registry **on the server**, so the image is in the first HTML paint
 * (no client fetch, no monogram flash). When the plan has no explicit sticker
 * (auto/none) it falls back to a neutral monogram so the card never shows a
 * broken image.
 *
 * The registry (838 stickers, NO 5 + NO 6) is read once at module load by
 * `sticker-assets`, so a list of many cards costs nothing extra.
 */
import { stickerPath } from "@/lib/sticker-assets";

export interface StickerThumbProps {
  artChoice: { kind: string; id?: number | null } | null;
  title: string;
  size?: number;
}

export function StickerThumb({ artChoice, title, size = 56 }: StickerThumbProps) {
  const stickerId =
    artChoice?.kind === "sticker" && typeof artChoice.id === "number"
      ? artChoice.id
      : null;

  const src = stickerId != null ? stickerPath(stickerId) : null;

  if (src) {
    return (
      <img
        src={src}
        alt={title}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        draggable={false}
        className="sticker-thumb"
        style={{ width: size, height: size }}
      />
    );
  }

  // Monogram fallback — never a broken image.
  const initial = title.trim().slice(0, 1) || "؟";
  return (
    <span
      className="sticker-thumb sticker-thumb--monogram"
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {initial}
    </span>
  );
}
