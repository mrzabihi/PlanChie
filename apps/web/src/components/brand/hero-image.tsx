import Image from "next/image";

/**
 * Brand hero scene — responsive landscape art direction.
 *
 * The on-disk hero set ships **two landscape widths per concept** (3:2 ratio):
 * `-1536.webp` (1536×1024) for desktop and `-768.webp` (768×512) for small
 * screens. There is **no** portrait re-composition in the current asset pack,
 * so we serve the smaller landscape via `srcSet` instead of swapping a portrait
 * file.
 *
 * The semantic concept names are aliases for the numeric filenames on disk
 * (01-idea, 02-city, 03-five-steps, 04-invitation, 05-same-path). Scenes are
 * opaque full-bleed illustrations, so they render inside a framed container
 * with a preserved 3:2 aspect ratio — unlike the transparent clay
 * illustrations which float with a drop-shadow.
 */

export type HeroConcept =
  | "01-world-in-your-hand"
  | "02-discover-experiences"
  | "03-create-a-plan"
  | "04-join-and-share"
  | "05-people-and-communities";

/** Concept → actual numeric base filename under `/brand/hero/`. */
const FILE: Record<HeroConcept, string> = {
  "01-world-in-your-hand": "01-idea",
  "02-discover-experiences": "02-city",
  "03-create-a-plan": "03-five-steps",
  "04-join-and-share": "04-invitation",
  "05-people-and-communities": "05-same-path",
};

const LANDSCAPE_SIZE = { width: 1536, height: 1024 } as const;

interface HeroImageProps {
  concept: HeroConcept;
  /** Meaningful Persian alt for content images; empty for decorative. */
  alt: string;
  /** Priority for the main hero of a page (above-the-fold). */
  priority?: boolean;
  /** Max width of the rendered frame. */
  maxWidth?: number;
  /** Sizes hint for the responsive source. */
  sizes?: string;
  className?: string;
}

export function HeroImage({
  concept,
  alt,
  priority = false,
  maxWidth = 560,
  sizes = "(max-width: 768px) 92vw, 560px",
  className,
}: HeroImageProps) {
  const base = FILE[concept];
  return (
    <picture className={className}>
      <source
        srcSet={`/brand/hero/${base}-1536.webp 1536w, /brand/hero/${base}-768.webp 768w`}
        sizes={sizes}
      />
      <Image
        src={`/brand/hero/${base}-1536.webp`}
        alt={alt}
        width={LANDSCAPE_SIZE.width}
        height={LANDSCAPE_SIZE.height}
        priority={priority}
        sizes={sizes}
        style={{ maxWidth: `${maxWidth}px`, width: "100%", height: "auto" }}
      />
    </picture>
  );
}
