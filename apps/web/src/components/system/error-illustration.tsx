/**
 * The recoverable-error illustration: Chiyo searching with a magnifying glass.
 *
 * Decorative only (`alt=""`, `aria-hidden`), so a failed image load leaves the
 * error page fully intact — the headline, copy and «تلاش دوباره» button never
 * depend on it. The gentle float lives in CSS (`.status__art`), is slow and
 * subtle, and is disabled under `prefers-reduced-motion`.
 *
 * A plain <img> is deliberate: the asset is a transparent PNG served as-is
 * (next.config sets images.unoptimized), and this keeps the error boundary
 * dependency-free — no next/image machinery inside a crash-recovery surface.
 */
export function ErrorIllustration() {
  return (
    <span className="status__art" aria-hidden="true">
      <img
        className="status__art-img"
        src="/assets/illustrations/errors/planchie-error-searching.png"
        alt=""
        width={540}
        height={720}
        decoding="async"
        draggable={false}
      />
    </span>
  );
}
