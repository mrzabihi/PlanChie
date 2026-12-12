/**
 * Branded animated mascot with an accessible reduced-motion fallback.
 *
 * `prefers-reduced-motion` swaps to the still frame via <picture>, so users
 * who prefer reduced motion see a static first frame instead of the loop.
 * No client JavaScript: the animation plays by default and the still frame is
 * the motion-safe path. The pause/resume control was removed (2026-12-07) —
 * it added a UI toggle whose state/logic is no longer needed on the status
 * pages; the <picture> fallback remains the accessibility mechanism.
 */
export function MotionMascot({
  src,
  still,
  alt,
  width = 720,
  height = 720,
}: {
  src: string;
  still: string;
  alt: string;
  width?: number;
  height?: number;
}) {
  return (
    <figure className="mascot">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcSet={still} />
        <img
          className="mascot__img"
          src={src}
          alt={alt}
          width={width}
          height={height}
          decoding="async"
        />
      </picture>
    </figure>
  );
}
